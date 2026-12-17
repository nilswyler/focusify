"""Local analysis and preparation. Estimates are musical cues, not rights decisions."""

import argparse
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from discover import dump, verify
from scipy import signal

SR = 44100


def decode(path):
    # Only verified local PCM, Vorbis, FLAC or our own MP3 exports reach ffmpeg.
    data = subprocess.check_output(
        [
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
            str(SR),
            "-t",
            "240",
            "-f",
            "f32le",
            "-",
        ]
    )
    return np.frombuffer(data, "<f4").reshape(-1, 2)


def level(x):
    return round(float(20 * np.log10(max(1e-9, x))), 2)


def analyze(x):
    mono = x.mean(axis=1)
    if not np.isfinite(mono).all() or len(x) < 4410 or np.max(abs(mono)) < 1e-6:
        raise ValueError("Invalid audio")
    n = len(mono) // 441
    env = np.sqrt(np.mean(mono[: n * 441].reshape(-1, 441) ** 2, axis=1))
    f, p = signal.welch(mono, SR, nperseg=min(16384, len(mono)))
    p = p / (p.sum() + 1e-20)
    peaks = signal.find_peaks(p)[0]
    peaks = peaks[(f[peaks] > 32) & (f[peaks] < 2900)]
    info = {
        "seconds": round(len(x) / SR, 3),
        "peak_db": level(abs(x).max()),
        "rms_db": level(np.std(mono)),
        "centroid_hz": round(float(p @ f)),
        "bass_fraction": round(float(p[f < 130].sum()), 3),
        "high_fraction": round(float(p[f > 3500].sum()), 3),
        "dynamic_db": level(np.quantile(env, 0.90) / max(1e-6, np.quantile(env, 0.10))),
    }
    if len(peaks):
        midi = np.rint(69 + 12 * np.log2(f[peaks] / 440)).astype(int)
        info["peak_midi"] = int(midi[p[peaks].argmax()])
        chroma = np.bincount(midi % 12, weights=p[peaks] ** 0.55, minlength=12)
        templates = {
            "major": [
                6.35,
                2.23,
                3.48,
                2.33,
                4.38,
                4.09,
                2.52,
                5.19,
                2.39,
                3.66,
                2.29,
                2.88,
            ],
            "minor": [
                6.33,
                2.68,
                3.52,
                5.38,
                2.60,
                3.53,
                2.54,
                4.75,
                3.98,
                2.69,
                3.34,
                3.17,
            ],
        }
        if n > 1200:
            score, note, mode = max(
                (np.corrcoef(chroma, np.roll(t, i))[0, 1], i, m)
                for i in range(12)
                for m, t in templates.items()
            )
            info["key_estimate"] = (
                ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"][note]
                + " "
                + mode
                if score > 0.53
                else None
            )
    if n > 1200:
        freqs, psd = signal.welch(env, 100, nperseg=min(2400, n), nfft=6000)
        ids = signal.find_peaks(psd, distance=10)[0]
        ids = ids[(freqs[ids] > 0.65) & (freqs[ids] < 35)]
        info["pulse_hz"] = [
            round(float(k), 2) for k in freqs[ids[np.argsort(-psd[ids])[:5]]]
        ]
        # Tempo candidates based on onset periodicity. Half/double ambiguities are common.
        flux = np.maximum(0, np.diff(np.log(env + env.mean() * 0.15)))
        flux = flux - flux.mean()
        ac = signal.correlate(flux, flux, method="fft")[len(flux) - 1 :]
        lags = signal.find_peaks(ac)[0]
        lags = lags[(lags >= 32) & (lags <= 96)]
        lag = int(lags[ac[lags].argmax()]) if len(lags) else 0
        info["tempo_estimate"] = (
            round(6000 / lag, 1) if lag and ac[lag] > 0.09 * ac[0] else None
        )
        info["crest_db"] = round(info["peak_db"] - info["rms_db"], 2)
        info["texture"] = (
            "rhythmic"
            if info["tempo_estimate"]
            else "sustained"
            if info["dynamic_db"] < 10
            else "variable"
        )
    return info


def prepare(work):
    assets = [
        json.loads(s) for s in (work / "provenance.jsonl").read_text().splitlines()
    ]
    folder = work / "analysis"
    folder.mkdir(exist_ok=True)

    def one(a):
        src = work / "sources" / a["file"]
        if verify(src, a) != a["sha256"]:
            raise ValueError("Re-fetch " + a["file"])
        path = folder / (src.stem + ".npy")
        x = decode(src)
        metrics = analyze(x)
        if a["kind"] == "sample":
            # Align the initial acoustic attack. Preserve 4ms of pre-roll.
            y = x.mean(axis=1)
            y = y[max(0, int(np.argmax(abs(y) > 0.02 * abs(y).max())) - 177) :]
            y = y[: 8 * SR]
            loud = max(np.std(y[: SR // 3]), np.std(y[:SR]), np.max(abs(y)) / 11)
            x = (y / loud).astype("f")
        np.save(path, x, allow_pickle=False)
        return {**a, **metrics}

    with ThreadPoolExecutor(max_workers=3) as pool:
        dump(work / "features.jsonl", pool.map(one, assets))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("workspace", type=Path)
    prepare(cli.parse_args().workspace)
