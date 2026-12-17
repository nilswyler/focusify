"""Review full-length mixes for changes in level and spectral balance."""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np

RATE = 16000
WINDOW = 4
TRIM = 16


def in_range(seconds):
    return 15 * 60 <= seconds <= 30 * 60


def bands(audio):
    """One row of broad-band powers per second. Combine channels after FFT."""
    frames = audio.reshape(-1, 4, RATE // 4, 2)
    spectra = np.fft.rfft(frames * np.hanning(RATE // 4)[None, None, :, None], axis=2)
    power = (np.abs(spectra) ** 2).mean(axis=(1, 3))
    edges = np.array([0, 80, 160, 320, 640, 1280, 2560, 5120])
    return np.add.reduceat(power, edges // 4, axis=1)


def decode(path):
    # Read bounded chunks even for a long session. Count decoded frames so that
    # MP3 encoder padding does not push a 30-minute mix over the limit.
    cmd = [
        "ffmpeg",
        "-nostdin",
        "-v",
        "error",
        "-xerror",
        "-protocol_whitelist",
        "file,pipe",
        "-i",
        str(path),
        "-map",
        "0:a:0",
        "-ac",
        "2",
        "-ar",
        str(RATE),
        "-f",
        "f32le",
        "pipe:1",
    ]
    rows = []
    count = 0
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        while data := proc.stdout.read(8 * RATE * 8):
            x = np.frombuffer(data, dtype="<f4").reshape(-1, 2)
            count += len(x)
            n = len(x) // RATE
            if n:
                rows.append(bands(x[: n * RATE]))
        if proc.wait() or not rows:
            raise ValueError(f"Could not decode {path}")
    return count / RATE, np.concatenate(rows)


def changes(power):
    """Find listening cues, without making an automatic musical quality judgment."""
    if (
        len(power) < 2 * (WINDOW + TRIM)
        or not np.isfinite(power).all()
        or not power.any()
    ):
        raise ValueError("Expected at least 40 seconds of non-silent audio")
    interior = power[TRIM:-TRIM]
    sums = np.vstack((np.zeros(power.shape[1]), np.cumsum(interior, axis=0)))
    avg = (sums[WINDOW:] - sums[:-WINDOW]) / WINDOW
    total = avg.sum(axis=1).clip(min=1e-20)
    db = 10 * np.log10(total)
    proportion = avg / total[:, None]
    level = np.abs(db[WINDOW:] - db[:-WINDOW])
    balance = np.abs(proportion[WINDOW:] - proportion[:-WINDOW]).sum(axis=1) / 2

    def stats(x):
        return {
            "p95": round(float(np.percentile(x, 95)), 4),
            "largest": round(float(x.max()), 4),
            "cueSeconds": int(np.argmax(x)) + TRIM + WINDOW,
        }

    return {"levelChangeDb": stats(level), "bandShareChange": stats(balance)}


def inspect(path):
    seconds, power = decode(path)
    return {
        "file": path.name,
        "seconds": seconds,
        "within15To30Minutes": in_range(seconds),
        **changes(power),
    }


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("mixes", nargs="+", type=Path)
    p.add_argument("--require-length", action="store_true")
    args = p.parse_args()
    results = [inspect(path) for path in args.mixes]
    print(json.dumps(results, indent=2, ensure_ascii=False))
    if args.require_length and not all(r["within15To30Minutes"] for r in results):
        raise SystemExit("A recording falls outside 15–30 minutes")
