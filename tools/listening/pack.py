"""Pack only the player, finished audio and credits. Keep the workspace private."""

import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile


def pack(work, output):
    paths = ["index.html", "CREDITS.txt", "LICENSES.txt"]
    hashes = set()
    for number in range(1, 31):
        path = f"media/{number:02}.mp3"
        item = json.loads((work / path).with_suffix(".json").read_text())
        sha = hashlib.sha256((work / path).read_bytes()).hexdigest()
        if sha != item["measurements"]["sha256"] or sha in hashes:
            raise ValueError(f"Duplicate or changed preview {number}")
        hashes.add(sha)
        paths.append(path)
    # Exclusive creation also keeps an existing user archive safe on re-runs.
    with ZipFile(output, mode="x") as archive:
        for name in paths:
            archive.write(work / name, f"Focusify Listening Room/{name}")
    print(output)


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("workspace", type=Path)
    a.add_argument("archive", type=Path)
    args = a.parse_args()
    pack(args.workspace, args.archive)
