"""Search local source metadata and turn listening feedback into a shortlist."""

import argparse
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean

# These are editorial search hints, not similarity judgments about unheard recordings.
TAGS = {
    "Deep pulse": "electronic techno synthesizer bass drummachine",
    "Atmospheric electronica": "electronic atmospheric ambient synthesizer",
    "Melodic house": "electronic house melodic progressive",
    "Downtempo": "downtempo chillout triphop electricpiano",
    "Liquid breaks": "drumandbass breakbeat bass electronic atmospheric",
    "Synthwave": "electronic synthesizer retro drummachine",
    "Lo-fi beats": "hiphop chillout downtempo electricpiano",
    "Jazzhop": "jazz hiphop lounge electricpiano",
    "Felt piano": "piano classical relaxing meditative",
    "Acoustic guitar": "acousticguitar classicalguitar folk relaxing",
    "Neoclassical": "classical piano strings cello",
    "Cinematic": "orchestral film soundtrack strings",
    "Organic percussion": "world percussion drum marimba",
    "Nature": "nature relaxing meditative newage",
    "Space ambient": "space ambient atmospheric synthesizer",
}


def read_ratings(data, previews):
    collection = (
        "focusify.recordings.1"
        if all("artist" in t for t in previews.values())
        else "focusify.listening.1"
    )
    if previews and all(t.get("variant") == "arrangement" for t in previews.values()):
        collection = "focusify.arrangement.1"
    if previews and all("stereo" in t for t in previews.values()):
        variants = {t.get("variant") for t in previews.values()}
        if len(variants) != 1 or not variants <= {None, "width", "motion", "voices"}:
            raise ValueError("Unexpected mix variants")
        collection = f"focusify.{variants.pop() or 'headphones'}.1"
    if not isinstance(data, dict) or data.get("collection") != collection:
        raise ValueError("Expected a listening room ratings export")
    items = data.get("tracks")
    if not isinstance(items, list) or len(items) != len(previews):
        raise ValueError("Incomplete feedback")
    seen = set()
    by_style = defaultdict(list)
    for item in items:
        if not isinstance(item, dict):
            raise TypeError("Invalid feedback")
        key = item.get("id")
        if not isinstance(key, str) or key not in previews or key in seen:
            raise ValueError("Invalid or duplicate preview")
        seen.add(key)
        piece = previews[key]
        stars, note = item.get("stars"), item.get("note")
        if (
            type(stars) is not int
            or stars not in range(6)
            or not isinstance(note, str)
            or len(note) > 700
            or piece["title"] != item.get("title")
        ):
            raise ValueError("Invalid rating or different collection")
        if stars:
            by_style[piece["style"]].append(
                (stars, piece["title"], piece.get("artist") or piece["bpm"], note)
            )
    return sorted(
        (
            (mean(x[0] for x in rows), style, sorted(rows, reverse=True))
            for style, rows in by_style.items()
        ),
        reverse=True,
    )


def search(rows, phrase="", style=None, limit=10, research=False):
    required = phrase.casefold().split()
    tags = set(TAGS[style].split()) if style else set()
    options = []
    for row in rows:
        source_tags = row.get("tags", [])
        if isinstance(source_tags, str):
            source_tags = [source_tags]
        terms = " ".join(
            [row["title"], row["creator"], row.get("collection", ""), *source_tags]
        ).casefold()
        if not all(q in terms for q in required):
            continue
        words = set(re.findall("[a-z0-9]+", terms))
        overlap = len(tags & words)
        if tags and not overlap:
            continue
        if research and ({"voice", "vocal", "vocals", "singing", "rap"} & words):
            continue
        status = row["status"]
        if research:
            # Only surface permissive-looking track pages for individual follow-up.
            # A metadata hit still never becomes a downloadable audio candidate.
            if status != "metadata-only" or not re.match(
                r"^https?://creativecommons\.org/(licenses/by/|publicdomain/zero/)",
                row["license"],
            ):
                continue
        elif status not in ("candidate", "review-only"):
            continue
        rank = (
            overlap,
            status == "candidate",
            row.get("kind") == "music",
            sum(q in row["title"].casefold() for q in required),
            min(300, row.get("duration", 0)),
        )
        options.append((rank, row))
    seen = set()
    for _, row in sorted(options, key=lambda pair: pair[0], reverse=True):
        key = row["creator"] if research else (row["creator"], row["title"])
        if key not in seen:
            seen.add(key)
            yield row
            if len(seen) >= limit:
                break


def text(s):
    return " ".join("".join(c if c.isprintable() else " " for c in s).split())


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("workspace", type=Path)
    a.add_argument(
        "--find", help="Match all terms in title, tags, creator or collection"
    )
    a.add_argument("--ratings", type=Path, help="Summarize an exported JSON file")
    a.add_argument(
        "--recordings",
        action="store_true",
        help="Review full recordings from catalog.json",
    )
    a.add_argument("--style", choices=TAGS)
    a.add_argument("--limit", type=int, default=8)
    a.add_argument(
        "--research", action="store_true", help="Use the separate noncommercial index"
    )
    args = a.parse_args()
    if args.limit < 1 or not (args.find or args.style or args.ratings):
        a.error("Provide a positive limit and a search, style or ratings file")
    work = args.workspace
    styles = [args.style]
    if args.recordings and (
        not args.ratings or args.find or args.research or args.style
    ):
        a.error("--recordings requires --ratings and a recording room directory")
    if args.ratings:
        if args.recordings:
            previews = {
                row["id"]: row
                for row in json.loads((work / "catalog.json").read_text())
            }
        else:
            previews = {}
            for i in range(1, 31):
                p = json.loads((work / f"media/{i:02}.json").read_text())
                previews[p["id"]] = p
        report = read_ratings(json.loads(args.ratings.read_text()), previews)
        counts = Counter(p["style"] for p in previews.values())
        print(f"{sum(len(rows) for _, _, rows in report)}/{len(previews)} rated")
        for average, style, rows in report:
            print(f"\n{text(style)}  {average:.1f}/5  ({len(rows)}/{counts[style]})")
            for stars, title, detail, note in rows:
                label = text(detail) if args.recordings else f"{detail} BPM"
                print(f"  {stars}  {text(title)} · {label}  {text(note)}")
        if not args.find and not args.style:
            if not args.research:
                return
            styles = [style for avg, style, _ in report if avg >= 4][:3]
            if not styles:
                print("No style has a four-star average yet.")
                return
    src = work / ("private-mtg.jsonl" if args.research else "catalog.jsonl")
    if not src.is_file():
        a.error(f"Build {src.name} with discover.py first")
    if args.research:
        print("\nNoncommercial research leads only. Verify terms and audio at source.")
    for style in styles:
        print("\n" + (style or "Matches"))
        with src.open() as f:
            hits = list(
                search(
                    map(json.loads, f),
                    args.find or "",
                    style,
                    args.limit,
                    args.research,
                )
            )
        for row in hits:
            print(
                text(
                    f"{row['title']} · {row['creator']} · {row['license']} · {row['status']}"
                )
            )
            print(" ", text(row["source"]))
        if not hits:
            print("No matches in this index.")


if __name__ == "__main__":
    main()
