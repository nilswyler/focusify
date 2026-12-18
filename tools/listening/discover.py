"""Local music catalog and a separate, explicitly selected audio cache."""

import argparse
import csv
import hashlib
import json
import re
import tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import quote, urlparse
from urllib.request import HTTPRedirectHandler, build_opener

SOURCES = {
    "vcsl": (
        "sgossner/VCSL",
        "c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e",
        "Versilian Studios",
    ),
    "instruments": (
        "facebookincubator/Meta-open-sound",
        "514c926efecdb3c7812bf00eedf8e5c8d61dd681",
        "Meta Creative Audio",
    ),
    "drums": (
        "sfzinstruments/virtuosity_drums",
        "9f04cf9a734527edfbb0a4eee1f674e45bbf71bc",
        "Austin McMahon, Versilian Studios & Karoryfer Samples",
    ),
    "nature": (
        "Leminno-org/ambient-sounds-library",
        "2247c64b77b0f4364e3f1a68db846bed5fe74527",
        "Leminno",
    ),
    "lofi": ("btahir/open-lofi", "49a4aa7266a5974ea721007db1349d5cde2a6c44", "btahir"),
}
# Track-level declarations checked at the linked pages. These are the only two
# OpenGameArt files enabled for this audition batch.
RECORDINGS = [
    (
        "osmotic_memory",
        "Osmotic Memory",
        "Tsorthan Grove",
        "9267f15f4be7f2ba30a6fdd14822f279e8e3296b7fe79f55867a56309e381dc8",
    ),
    (
        "steller_dreams",
        "Steller Dreams",
        "Synth-thetic",
        "dc8a1f0e494b84b6b2124ed66201dfc353b4121c234473db43b6fa7df43f8d88",
    ),
]
HOSTS = {
    "api.github.com",
    "raw.githubusercontent.com",
    "github.com",
    "release-assets.githubusercontent.com",
    "opengameart.org",
}
CC0 = "https://creativecommons.org/publicdomain/zero/1.0/"


# The remote catalog cannot authorize a new sample or change its digest.
PINS = json.loads(Path(__file__).with_name("samples.sha256.json").read_text())


def check_origin(url):
    u = urlparse(url)
    if u.scheme != "https" or u.netloc not in HOSTS:
        raise ValueError("Unexpected download origin")


class CheckedRedirect(HTTPRedirectHandler):
    max_redirections = 4

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_origin(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url, target, limit=60_000_000):
    check_origin(url)
    opener = build_opener(CheckedRedirect())
    with opener.open(url, timeout=60) as response, tempfile.TemporaryDirectory(
        dir=target.parent
    ) as tmp:
        stage = Path(tmp) / "download"
        with stage.open("xb") as out:
            remaining = limit
            while block := response.read(min(65536, remaining + 1)):
                remaining -= len(block)
                if remaining < 0:
                    raise ValueError("Oversized download")
                out.write(block)
        stage.replace(target)


def meta(cache, filename, url):
    path = cache / filename
    if not path.exists():
        tmp = path.with_suffix(".part")
        download(url, tmp)
        if filename.endswith(".json"):
            json.loads(tmp.read_text())
        tmp.replace(path)
    return path


def raw(repo, rev, path):
    return f"https://raw.githubusercontent.com/{repo}/{rev}/{quote(path)}"


def catalog(cache):
    for key, (repo, rev, creator) in SOURCES.items():
        file = {"nature": "manifest.json", "lofi": "catalog.json"}.get(key)
        url = (
            raw(repo, rev, file)
            if file
            else f"https://api.github.com/repos/{repo}/git/trees/{rev}?recursive=1"
        )
        data = json.loads(meta(cache, key + ".json", url).read_text())
        link = f"https://github.com/{repo}/tree/{rev}"
        entry = {
            "collection": key,
            "creator": creator,
            "source": link,
            "license": "CC0-1.0",
            "terms": CC0,
            "revision": rev,
        }
        if key == "lofi":
            for track in data["tracks"]:
                yield dict(
                    entry,
                    title=track["title"],
                    tags=track["category"],
                    kind="music",
                    license=data["license"],
                    status="review-only",
                    note="Contributor reports AI generation. Review rights before any use.",
                )
        elif key == "nature":
            for item in data["sounds"]:
                if item["license"] != "CC0-1.0" or not item.get(
                    "source_url", ""
                ).startswith("https://freesound.org/"):
                    continue
                yield dict(
                    entry,
                    title=item["sound_id"],
                    kind="field",
                    duration=item["duration_seconds"],
                    source=item["source_url"],
                    url=item["url"],
                    creator=item["creator"],
                    sha256=item["asset_sha256"],
                    status="candidate",
                )
        else:
            if data["truncated"]:
                raise ValueError("Incomplete Git tree")
            for f in data["tree"]:
                path = f["path"]
                if not path.endswith((".flac", ".wav", ".ogg")):
                    continue
                if key == "instruments" and not path.startswith(
                    (
                        "systems/instruments/meta-nylon-guitar/",
                        "systems/instruments/meta-steel-guitar/",
                        "systems/instruments/meta-piano/",
                    )
                ):
                    continue
                yield dict(
                    entry,
                    title=Path(path).name,
                    tags=path.rsplit("/", 1)[0],
                    kind="sample",
                    url=raw(repo, rev, path),
                    blob=f["sha"],
                    status="candidate",
                )
    for slug, title, artist, sha in RECORDINGS:
        yield {
            "collection": "oga",
            "title": title,
            "creator": artist,
            "source": "https://opengameart.org/content/" + slug.replace("_", "-"),
            "license": "CC0-1.0",
            "terms": CC0,
            "kind": "music",
            "tags": "ambient",
            "url": f"https://opengameart.org/sites/default/files/{slug}.flac",
            "sha256": sha,
            "status": "candidate",
        }


def research(cache):
    """Optional noncommercial research index only. Never feed this metadata into the player."""
    base = "https://raw.githubusercontent.com/MTG/mtg-jamendo-dataset/cafd8e20c265ed84f1e61f1c875327971f43a62f/"
    terms = meta(cache, "audio_licenses.txt", base + "audio_licenses.txt").read_text()
    licenses = dict(
        re.findall(
            r"(?m)^([0-9/]+\.mp3)\n[^\n]*\n[^\n]*?(https?://creativecommons.org/\S+)",
            terms,
        )
    )
    with meta(cache, "raw.meta.tsv", base + "data/raw.meta.tsv").open() as f:
        names = {
            x[0]: x
            for x in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE)
            if len(x) == 8
        }
    with meta(cache, "raw.tsv", base + "data/raw.tsv").open() as f:
        for x in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            if len(x) < 6 or not x[0].startswith("track_") or x[0] not in names:
                continue
            name = names[x[0]]
            if not re.search(
                "ambient|instrumental|chillout|downtempo|electronic|piano|classical|lofi|jazz|soundtrack|atmospheric|techno|meditation",
                " ".join(x[5:]),
            ):
                continue
            if float(x[4]) < 60:
                continue
            yield {
                "id": x[0],
                "title": name[3],
                "creator": name[4],
                "source": name[7],
                "tags": x[5:],
                "duration": float(x[4]),
                "license": licenses.get(x[3], "unknown"),
                "status": "metadata-only",
            }


def pitch(token):
    m = re.fullmatch(r"([A-G])([s#]?)(-?\d)", token)
    if not m:
        raise ValueError(token)
    return 12 * (1 + int(m[3])) + "C D EF G A B".index(m[1]) + int(bool(m[2]))


def instrument(row):
    title = row["title"]
    group = row["collection"]
    if group == "instruments":
        m = re.search(
            r"^INS(Piano|GuitarNylon|GuitarSteel).*?_Vel01(?:Finger)?_(\w+)_01.ogg$",
            title,
        )
        if m:
            voice = {"Piano": "felt", "GuitarNylon": "nylon", "GuitarSteel": "steel"}[
                m[1]
            ]
            note = pitch(m[2])
            if 36 <= note <= 84 and note % 3 == 0:
                return voice, note
    elif group == "vcsl":
        for voice, pat in [
            ("mallet", r"Marimba_hit_Outrigger_(.+)_soft_01.wav"),
            ("vibes", r"Vibes_soft_(.+)_v1_rr\d_Main.wav"),
            ("fm", r"FMPiano_(.+)_vl1.wav"),
        ]:
            m = re.fullmatch(pat, title)
            if m and 40 <= pitch(m[1]) <= 82:
                return voice, pitch(m[1])
    elif group == "drums":
        for i, (v, name) in enumerate(
            [
                ("hat", "hh_closed_vl2_rr1"),
                ("ride", "ride_ride_vl2_rr1"),
                ("jazzkick", "kick_snoff_vl2_rr1"),
                ("rim", "snare_crossstick_vl5"),
                ("snare", "snare_center_vl6"),
                ("mute", "snare_muted_vl4"),
            ]
        ):
            if title == f"mid_{name}.flac":
                return v, 60
    elif group == "nature" and title in {
        "rain-soft",
        "nature-forest-day",
        "water-stream",
        "water-river",
        "wind-breeze",
    }:
        return title, 60
    elif group == "oga":
        return title.split()[0].lower(), 60


def pick(rows):
    # One sample per pitch. Prefer the lowest fret for duplicate guitar notes.
    choices = {}
    for row in rows:
        if row["status"] != "candidate" or row["license"] != "CC0-1.0":
            continue
        key = instrument(row)
        if key:
            voice, note = key
            choices.setdefault(
                key,
                dict(
                    row,
                    voice=voice,
                    midi=note,
                    file=f"{voice}-{note}" + Path(row["url"]).suffix,
                ),
            )
    return list(choices.values())


def verify(path, row):
    if path.stat().st_size > 60_000_000:
        raise ValueError("Oversized sample")
    content = path.read_bytes()
    checksum = hashlib.sha256(content).hexdigest()
    expected = PINS.get(row.get("file"))
    if checksum != expected:
        raise ValueError("Audio checksum mismatch")
    if content[:4] not in [b"RIFF", b"OggS", b"fLaC"]:
        raise ValueError("Unexpected audio header")
    return checksum


def fetch(folder, row):
    if not re.fullmatch(r"[a-z0-9-]+\.(wav|flac|ogg)", row["file"]):
        raise ValueError("Unexpected sample filename")
    path = folder / row["file"]
    if path.is_symlink():
        raise ValueError("Unexpected sample link")
    if not path.exists():
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            part = Path(tmp) / path.name
            download(row["url"], part)
            verify(part, row)
            part.replace(path)
    return dict(
        row,
        sha256=verify(path, row),
        acquired=datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
    )


def dump(path, rows):
    tmp = path.with_suffix(".pending")
    count = 0
    with tmp.open("w") as f:
        for item in rows:
            print(json.dumps(item, ensure_ascii=False), file=f)
            count += 1
    tmp.replace(path)
    print(path.name, count, flush=True)


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("workspace", type=Path)
    a.add_argument(
        "--fetch",
        action="store_true",
        help="Fetch the audition palette, never full catalogs",
    )
    a.add_argument(
        "--research",
        action="store_true",
        help="Add a private MTG-Jamendo metadata index for noncommercial research only",
    )
    args = a.parse_args()
    work = args.workspace
    cache = work / "cache"
    cache.mkdir(parents=True, exist_ok=True)
    rows = list(catalog(cache))
    dump(work / "catalog.jsonl", rows)
    if args.research:
        dump(work / "private-mtg.jsonl", research(cache))
    if args.fetch:
        folder = work / "sources"
        folder.mkdir(exist_ok=True)
        with ThreadPoolExecutor(max_workers=4) as pool:
            dump(
                work / "provenance.jsonl",
                pool.map(lambda row: fetch(folder, row), pick(rows)),
            )


if __name__ == "__main__":
    main()
