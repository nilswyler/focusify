"""Pack only the player, finished audio and credits. Keep the workspace private."""

import argparse
import hashlib
import json
import re
import sqlite3
from pathlib import Path
from zipfile import ZipFile


def preview_files(work):
    for number in range(1, 31):
        path = f"media/{number:02}.mp3"
        item = json.loads((work / path).with_suffix(".json").read_text())
        yield path, item["measurements"]["sha256"]


def recording_files(work):
    tracks = json.loads((work / "catalog.json").read_text())
    if not isinstance(tracks, list) or not tracks:
        raise ValueError("Expected a nonempty recordings catalog")
    db = sqlite3.connect(
        (work / "catalog.sqlite").resolve().as_uri() + "?mode=ro", uri=True
    )
    try:
        library = dict(db.execute("SELECT file,sha256 FROM tracks"))
    finally:
        db.close()
    if len(library) != len(tracks):
        raise ValueError("Database does not match the catalog")
    for t in tracks:
        if (
            not re.fullmatch("[a-z0-9-]{1,60}", t["id"])
            or t["file"] != f"media/{t['id']}.mp3"
            or t["license"] != "CC0-1.0"
            or t["kbps"] != 128
            or library.get(t["file"]) != t["sha256"]
        ):
            raise ValueError("Unverified recording or mismatched database")
        yield t["file"], t["sha256"]
        if "stereo" in t:
            ref = t["stereo"]
            if ref["file"] != f"stereo/{t['id']}.mp3":
                raise ValueError("Unexpected stereo reference path")
            yield ref["file"], ref["sha256"]


def pack(work, output, recordings=False):
    paths = ["index.html", "CREDITS.txt", "LICENSES.txt"]
    if recordings:
        paths.extend(["catalog.json", "catalog.sqlite", "Focusify.m3u8"])
    hashes = set()
    files = recording_files(work) if recordings else preview_files(work)
    for path, expected in files:
        with (work / path).open("rb") as f:
            sha = hashlib.file_digest(f, "sha256").hexdigest()
        if sha != expected or sha in hashes:
            raise ValueError(f"Duplicate or changed track {path}")
        hashes.add(sha)
        paths.append(path)
    for name in paths:
        if (
            not (work / name).is_file()
            or (work / name).resolve() != work.resolve() / name
        ):
            raise ValueError(f"Missing or linked file {name}")
    # Exclusive creation also keeps an existing user archive safe on re-runs.
    folder = "Focusify Recordings" if recordings else "Focusify Listening Room"
    with ZipFile(output, mode="x") as archive:
        for name in paths:
            archive.write(work / name, f"{folder}/{name}")
    print(output)


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("workspace", type=Path)
    a.add_argument("archive", type=Path)
    a.add_argument("--recordings", action="store_true")
    args = a.parse_args()
    pack(args.workspace, args.archive, args.recordings)
