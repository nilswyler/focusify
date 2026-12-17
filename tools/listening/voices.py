"""Stereo synth voice for the listening room. No pan or delay stage."""

from functools import lru_cache

import numpy as np

TABLE = 8192


@lru_cache(maxsize=128)
def _wave(key, harmonics):
    # One tuning and gate, two separate wavetable spectra. Keeping one common
    # fundamental avoids beating the note from one channel to the other.
    rng = np.random.default_rng(key)
    phase = np.arange(TABLE) * (2 * np.pi / TABLE)
    left = np.sin(phase)
    right = left.copy()
    partials = (0.54, 0.38, 0.21, 0.145, 0.095, 0.064, 0.033, 0.02)
    for n, amplitude in enumerate(partials[: harmonics - 1], start=2):
        start = rng.uniform(-np.pi, np.pi)
        offset = rng.uniform(0.67, 0.94) * (-1 if n % 2 else 1)
        color = rng.uniform(-0.17, 0.17)
        left += amplitude * (1 + color) * np.sin(n * phase + start + offset)
        right += amplitude * (1 - color) * np.sin(n * phase + start - offset)
    pair = np.stack((left, right), axis=1)
    pair /= np.sqrt(2 * np.mean(pair**2, axis=0))
    return np.vstack((pair, pair[0])).astype("f")


def voice(phase, pitch, sample_rate, key):
    """Render radians of a continuous note. Apply a shared envelope to the pair."""
    if not 0 < pitch < sample_rate / 2:
        raise ValueError("Expected a playable fundamental")
    wave = _wave(key, min(9, max(1, int(0.46 * sample_rate / pitch))))
    position = np.asarray(phase) * (TABLE / (2 * np.pi))
    whole = np.floor(position)
    index = whole.astype(np.int64) % TABLE
    frac = (position - whole).astype("f")[:, None]
    return wave[index] * (1 - frac) + wave[index + 1] * frac
