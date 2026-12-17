"""Build loudness-matched previews and measure the final encoded files."""

import argparse
import hashlib
import json
import re
import subprocess
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from features import SR, analyze, decode
from score import BOOK, compose


def loudness(src):
    r = subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-hide_banner",
            "-nostats",
            "-i",
            str(src),
            "-af",
            "ebur128=peak=true",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    report = r.stderr.split("Summary:")[-1]
    return {
        k: float(re.search(p, report)[1])
        for k, p in {
            "lufs": r"I:\s+(\S+) LUFS",
            "truePeak": r"Peak:\s+(\S+) dBFS",
            "range": r"LRA:\s+(\S+) LU",
        }.items()
    }


def render(task):
    from scipy.io.wavfile import write

    i, work = task
    genre, one, two = BOOK[i // 2]
    piece = (one, two)[i % 2]
    name = f"{i + 1:02}"
    out = work / "media"
    out.mkdir(exist_ok=True)
    y, used = compose(i, work)
    with tempfile.TemporaryDirectory(dir=work) as tmp:
        wav = Path(tmp) / "master.wav"
        file = Path(tmp) / (name + ".mp3")
        write(wav, SR, y.astype("f"))
        m = loudness(wav)
        adj = min(-19 - m["lufs"], -2.3 - m["truePeak"])
        subprocess.run(
            [
                "ffmpeg",
                "-nostdin",
                "-v",
                "error",
                "-i",
                str(wav),
                "-af",
                f"volume={adj}dB",
                "-codec:a",
                "libmp3lame",
                "-b:a",
                "256k",
                "-metadata",
                f"title={piece.title}",
                "-metadata",
                "artist=Focusify",
                "-metadata",
                f"genre={genre}",
                str(file),
            ],
            check=True,
        )
        stats = loudness(file)
        rendered = decode(file)
        if stats["truePeak"] > -0.9 or abs(rendered).max() >= 1:
            raise ValueError("Peak too high")
        stats.update(analyze(rendered))
        stats["sha256"] = hashlib.sha256(file.read_bytes()).hexdigest()
        bins = np.array_split(rendered, 180)
        amp = np.array([np.std(b) for b in bins]) ** 0.78
        item = {
            "id": "volume1-" + name,
            "file": "media/" + file.name,
            "title": piece.title,
            "style": genre,
            "bpm": piece.bpm,
            "description": piece.detail,
            "seconds": stats["seconds"],
            "wave": np.round(amp / max(amp) * 100).astype(int).tolist(),
            "used": used,
            "measurements": stats,
        }
        file.replace(out / file.name)
        (out / (name + ".json")).write_text(
            json.dumps(item, ensure_ascii=False, indent=2)
        )
    print(name, piece.title, stats["lufs"], stats["truePeak"], flush=True)


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("workspace", type=Path)
    a.add_argument("--only", nargs="+", type=int, choices=range(1, 31))
    a.add_argument("--jobs", type=int, default=3)
    args = a.parse_args()
    tasks = [(i - 1, args.workspace) for i in (args.only or range(1, 31))]
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        list(pool.map(render, tasks))
