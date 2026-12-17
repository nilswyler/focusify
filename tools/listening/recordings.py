"""Build an offline library from individually reviewed, local CC0 recordings."""

import argparse
import hashlib
import json
import re
import sqlite3
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse

import numpy as np
from render import loudness


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def labels(values):
    return (
        isinstance(values, list)
        and bool(values)
        and all(isinstance(s, str) and s.strip() and s.isprintable() for s in values)
        and len(set(values)) == len(values)
    )


def validate(rows, folder):
    if not isinstance(rows, list) or not rows:
        raise ValueError("Empty selection")
    ids = set()
    hashes = set()
    for row in rows:
        key = row["id"]
        if (
            not re.fullmatch("[a-z0-9-]{1,60}", key)
            or key in ids
            or row["sha256"] in hashes
            or row["license"] != "CC0-1.0"
            or row["kind"] not in ("Music", "Nature")
            or not labels(row["moods"])
            or not labels(row["activities"])
            or not set(row["activities"]) <= {"Focus", "Relax", "Sleep", "Meditate"}
            or not all(
                isinstance(s, str) and s.strip() and s.isprintable()
                for s in [row["title"], row["artist"], row["style"]]
            )
        ):
            raise ValueError(f"Check metadata, rights or duplicate audio for {key}")
        for name in ("source", "catalog"):
            if name == "catalog" and name not in row:
                continue
            link = urlparse(row[name])
            if link.scheme != "https" or not link.hostname or link.username:
                raise ValueError("Expected a public HTTPS credit")
        src = folder / row["original"]
        if (
            src.resolve().parent != folder.resolve()
            or not src.is_file()
            or digest(src) != row["sha256"]
        ):
            raise ValueError(f"Unverified original for {key}")
        hashes.add(row["sha256"])
        ids.add(key)


def probe(path):
    result = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-protocol_whitelist",
            "file,pipe",
            "-select_streams",
            "a:0",
            "-show_entries",
            "stream=codec_name,bit_rate,channels,sample_rate,duration:format_tags=copyright,license",
            "-of",
            "json",
            path,
        ]
    )
    return json.loads(result)


def waveform(path):
    # Analyze the entire encoded stream, including the end of long tracks.
    samples = subprocess.check_output(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-xerror",
            "-i",
            path,
            "-ac",
            "1",
            "-ar",
            "2000",
            "-f",
            "f32le",
            "pipe:1",
        ]
    )
    y = np.frombuffer(samples, "<f4")
    if len(y) < 2000 or not np.all(np.isfinite(y)) or not np.any(y):
        raise ValueError(f"Invalid audio in {path}")
    bins = np.array([np.std(b) for b in np.array_split(y, 180)]) ** 0.64
    return np.round(100 * bins / max(bins)).astype(int).tolist()


def encode(row, src, output):
    path = src / row["original"]
    fmt = probe(path)
    if fmt["streams"][0]["codec_name"] not in {
        "mp3",
        "flac",
        "vorbis",
        "pcm_s16le",
        "pcm_s24le",
        "pcm_s32le",
        "pcm_f32le",
        "opus",
        "aac",
    }:
        raise ValueError(f"Unexpected codec for {path}")
    for text in fmt.get("format", {}).get("tags", {}).values():
        if text and not re.search(
            r"publicdomain/zero|CC0|public domain", text, re.IGNORECASE
        ):
            raise ValueError(f"Review conflicting license metadata for {path}")
    meta = {
        k: row[k]
        for k in (
            "id",
            "artist",
            "title",
            "kind",
            "style",
            "source",
            "license",
            "moods",
            "activities",
        )
    }
    if "catalog" in row:
        meta["catalog"] = row["catalog"]
    meta["sourceSha256"] = row["sha256"]
    meta["file"] = "media/" + row["id"] + ".mp3"
    dest = output / meta["file"]
    before = loudness(path)
    gain = min(-19 - before["lufs"], -2.5 - before["truePeak"])
    with tempfile.TemporaryDirectory(dir=output) as td:
        f = Path(td) / dest.name
        tags = {
            "artist": row["artist"],
            "title": row["title"],
            "genre": row["style"],
            "copyright": "CC0 1.0",
            "comment": row["source"],
        }
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-xerror",
                "-nostdin",
                "-protocol_whitelist",
                "file,pipe",
                "-i",
                path,
                "-map",
                "0:a:0",
                "-map_metadata",
                "-1",
                "-map_chapters",
                "-1",
                "-ac",
                "2",
                "-ar",
                "44100",
                "-af",
                f"volume={gain}dB",
                "-c:a",
                "libmp3lame",
                "-b:a",
                "128k",
                *[v for k, s in tags.items() for v in ["-metadata", f"{k}={s}"]],
                f,
            ],
            check=True,
        )
        info = probe(f)["streams"][0]
        seconds = round(float(info["duration"]), 3)
        stats = loudness(f)
        if (
            int(info["bit_rate"]) != 128000
            or info["codec_name"] != "mp3"
            or info["channels"] != 2
            or info["sample_rate"] != "44100"
            or stats["truePeak"] > -0.7
            or not -40 < stats["lufs"] < -17
            or abs(seconds - float(fmt["streams"][0]["duration"])) > 1
        ):
            raise ValueError(f"Failed playback checks for {path}: {info}, {stats}")
        meta.update(
            seconds=seconds,
            sha256=digest(f),
            kbps=128,
            wave=waveform(f),
            measurements=stats,
        )
        f.replace(dest)
    print(row["title"], seconds, stats["lufs"], stats["truePeak"], flush=True)
    return meta


def index(output, tracks):
    with tempfile.TemporaryDirectory(dir=output) as td:
        path = Path(td) / "catalog.sqlite"
        db = sqlite3.connect(path)
        try:
            with db:
                db.execute(
                    "CREATE TABLE tracks(id TEXT PRIMARY KEY, title TEXT, artist TEXT, style TEXT, kind TEXT, seconds REAL, kbps INTEGER, file TEXT UNIQUE, license TEXT, source TEXT, sourceSha256 TEXT, sha256 TEXT UNIQUE)"
                )
                db.execute(
                    "CREATE TABLE moods(id TEXT REFERENCES tracks(id), mood TEXT, PRIMARY KEY(id,mood))"
                )
                db.execute(
                    "CREATE TABLE activities(id TEXT REFERENCES tracks(id), activity TEXT, PRIMARY KEY(id,activity))"
                )
                db.executemany(
                    "INSERT INTO tracks VALUES(:id,:title,:artist,:style,:kind,:seconds,:kbps,:file,:license,:source,:sourceSha256,:sha256)",
                    tracks,
                )
                db.executemany(
                    "INSERT INTO moods VALUES(?,?)",
                    [(r["id"], m) for r in tracks for m in r["moods"]],
                )
                db.executemany(
                    "INSERT INTO activities VALUES(?,?)",
                    [(r["id"], a) for r in tracks for a in r["activities"]],
                )
                db.execute("CREATE INDEX style ON tracks(style)")
        finally:
            db.close()
        path.replace(output / "catalog.sqlite")
    (output / "catalog.json").write_text(
        json.dumps(tracks, ensure_ascii=False, indent=2) + "\n"
    )
    (output / "Focusify.m3u8").write_text(
        "#EXTM3U\n"
        + "".join(
            f"#EXTINF:{round(r['seconds'])},{r['artist']} - {r['title']}\n{r['file']}\n"
            for r in tracks
        )
    )


def build(selection, folder, output, jobs):
    rows = json.loads(selection.read_text())
    validate(rows, folder)
    (output / "media").mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=jobs) as pool:
        tracks = list(pool.map(lambda r: encode(r, folder, output), rows))
    index(output, tracks)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("selection", type=Path)
    p.add_argument("folder", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--jobs", type=int, default=3)
    args = p.parse_args()
    build(args.selection, args.folder, args.output, args.jobs)
