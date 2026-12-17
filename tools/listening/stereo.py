"""Screen unprocessed sources for stereo separation and changing channel balance."""

import argparse
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from recordings import probe, validate

RATE = 44100
WINDOW = RATE // 4


def blocks(path):
    with subprocess.Popen(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-xerror",
            "-protocol_whitelist",
            "file,pipe",
            "-i",
            path,
            "-map",
            "0:a:0",
            "-ac",
            "2",
            "-ar",
            str(RATE),
            "-f",
            "f32le",
            "pipe:1",
        ],
        stdout=subprocess.PIPE,
    ) as process:
        while chunk := process.stdout.read(8 * RATE * 8):
            yield np.frombuffer(chunk, "<f4").reshape(-1, 2).astype(float)
        if process.wait():
            raise ValueError(f"Failed to decode {path}")


def measure(samples, channels):
    """Use all frames for correlation and active quarter seconds for balance."""
    left = right = cross = side = mid = 0.0
    energy = []
    taper = np.hanning(WINDOW)[None, :, None]
    for frame in samples:
        l, r = frame.T
        left += np.sum(l * l)
        right += np.sum(r * r)
        cross += np.sum(l * r)
        side += np.sum((l - r) ** 2)
        mid += np.sum((l + r) ** 2)
        # Exclude the bass anchor. Track changes in the balance of the upper mix.
        count = len(frame) // WINDOW
        if count:
            windows = frame[: count * WINDOW].reshape(count, WINDOW, 2)
            spectrum = np.fft.rfft(windows * taper, axis=1)
            energy.append(np.sum(np.abs(spectrum[:, 45:1875]) ** 2, axis=1))
    if not energy or not np.isfinite(left + right) or left + right <= 0:
        raise ValueError("Expected at least 250 ms of non-silent audio")
    powers = np.concatenate(energy)
    levels = powers.sum(axis=1)
    active = powers[levels > max(levels.max() * 0.001, 1e-10)]
    spread = None
    if len(active) >= 4:
        db = 10 * np.log10((active[:, 0] + 1e-12) / (active[:, 1] + 1e-12))
        lo, hi = np.percentile(db, [10, 90])
        spread = round(float(hi - lo), 2)
    if channels == 1:
        flag = "mono"
    elif min(left, right) == 0:
        flag = "one silent channel"
    elif side == 0:
        flag = "identical channels"
    elif cross < 0:
        flag = "check mono compatibility"
    elif side <= mid * 10 ** (-24 / 10):
        flag = "narrow"
    else:
        flag = "distinct channels"
    return {
        "channels": channels,
        "check": flag,
        "correlation": round(float(cross / np.sqrt(left * right)), 5)
        if min(left, right) > 0
        else None,
        "sideMidDb": round(float(10 * np.log10(side / mid)), 2)
        if min(side, mid) > 0
        else None,
        "balanceSpanDb": spread,
    }


def screen(rows, folder):
    validate(rows, folder)

    def inspect(row):
        path = folder / row["original"]
        channels = probe(path)["streams"][0]["channels"]
        return {
            "id": row["id"],
            "title": row["title"],
            "style": row["style"],
            **measure(blocks(path), channels),
        }

    with ThreadPoolExecutor(max_workers=3) as pool:
        return list(pool.map(inspect, rows))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("selection", type=Path)
    parser.add_argument("originals", type=Path)
    args = parser.parse_args()
    rows = json.loads(args.selection.read_text())
    print(json.dumps(screen(rows, args.originals), indent=2, allow_nan=False))
