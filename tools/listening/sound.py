"""Stereo rendering primitives shared by the listening studies."""

import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from features import SR
from scipy import signal

ROOT = Path(__file__).resolve().parents[2]
PI2 = 2 * np.pi


def axis(length):
    return np.arange(round(SR * length)) / SR


def hz(key):
    return 440 * 2 ** ((key - 69) / 12)


def rise(t):
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(t, 0, 1))


def band(x, lo, hi):
    return signal.sosfilt(
        signal.butter(2, [lo, hi], btype="bandpass", fs=SR, output="sos"), x, axis=0
    ).astype("f")


def rms(x):
    return float(np.sqrt(np.mean(x * x)))


def level(x, gain):
    return x * (gain / max(1e-6, rms(x)))


def window(t, attack, decay, release):
    return rise(t / attack) * np.exp(-t / decay) * rise((t[-1] - t) / release)


def envelope(x, values):
    return x * values.astype("f")[:, None]


def send(bus, mono, start=0, gain=1, pan=0):
    k = round(start * SR)
    a = max(0, k)
    b = min(len(bus), k + len(mono))
    if b <= a:
        return
    y = mono[a - k : b - k]
    if y.ndim == 2:
        bus[a:b] += gain * y
    else:
        bus[a:b, 0] += y * (gain * np.sqrt(1 - pan))
        bus[a:b, 1] += y * (gain * np.sqrt(1 + pan))


def room(x, rng, rt):
    out = np.zeros_like(x)
    for channel in range(2):
        t = axis(rt * 1.1)
        ir = (
            band(rng.normal(size=len(t)), 180, 5200) * np.exp(-7 * t / rt)
            + band(rng.normal(size=len(t)), 120, 1900) * np.exp(-5 * t / rt)
        ) * rise((t - 0.03) / 0.087)
        ir = ir / np.linalg.norm(ir)
        out[:, channel] = signal.oaconvolve(
            0.76 * x[:, channel] + 0.24 * x[:, 1 - channel], ir.astype("f")
        )[: len(x)]
    return out


class Studio:
    def __init__(self, work, bpm, bars, seed):
        self.work = work
        self.seconds = bars * 240 / bpm
        self.beat = 60 / bpm
        self.bars = bars
        self.rng = np.random.default_rng(812000 + seed)
        self.t = axis(self.seconds)
        self.layers = {
            k: np.zeros((len(self.t), 2), "f")
            for k in ("drums", "low", "pad", "keys", "lead", "air", "texture")
        }
        self.index = {}
        self.used = set()
        for a in map(json.loads, (work / "features.jsonl").read_text().splitlines()):
            note = a["midi"] + (12 if a["voice"] in ("mallet", "vibes") else 0)
            self.index.setdefault(a["voice"], {})[note] = a["file"]
        for v, k, s, l, file in json.loads((ROOT / "src/audio/bank.json").read_text()):
            if v in ("harp", "strings"):
                self.index.setdefault(v, {})[k] = (s, l, file)
        self.memo = {}
        self.voice = lru_cache(maxsize=128)(self.make)

    def sample(self, voice, note=60):
        notes = self.index[voice]
        key = min(notes, key=lambda x: abs(x - note))
        file = notes[key]
        if isinstance(file, str):
            self.used.add(file)
            path = self.work / "analysis" / (Path(file).stem + ".npy")
            y = np.load(path, mmap_mode="r", allow_pickle=False)
            return key, y
        s, l, name = file
        self.used.add("chamber/" + name)
        y = np.memmap(
            ROOT / "public/chamber.pcm", dtype="<i2", mode="r", offset=s * 2, shape=(l,)
        ).astype("f")
        return key, y / max(np.std(y[:24000]), 1e-6)

    def make(self, voice, note):
        if voice in self.index:
            key, y = self.sample(voice, note)
            speed = (24000 / SR if voice in ("harp", "strings") else 1) * 2 ** (
                (note - key) / 12
            )
            if speed == 1:
                return y
            return np.interp(
                np.arange(0, len(y) - 1, speed), np.arange(len(y)), y
            ).astype("f")
        t = axis(
            {
                "kick": 0.5,
                "tick": 0.16,
                "clap": 0.29,
                "sub": 5,
                "bass": 1.3,
                "pluck": 1.8,
                "silk": 3.8,
                "reed": 4,
                "rhodes": 4,
                "pluck2": 1.5,
                "saw": 2,
            }.get(voice, 2)
        )
        ph = PI2 * hz(note) * t
        if voice == "kick":
            p = PI2 * (
                hz(note) * t
                + 2.68 * (1 - np.exp(-t / 0.024))
                + 0.2 * (1 - np.exp(-t / 0.0014))
            )
            y = np.tanh(
                1.5 * np.sin(p) + 0.14 * np.sin(p * 2.01) * np.exp(-t / 0.06)
            ) * window(t, 0.0018, 0.111, 0.08)
            y += (
                0.048
                * band(self.rng.normal(size=len(t)), 500, 6200)
                * window(t, 0.0005, 0.009, 0.02)
            )
        elif voice == "tick":
            y = (
                band(self.rng.normal(size=len(t)), 5300, 13800)
                + 0.2 * np.sin(PI2 * 6790 * t)
            ) * window(t, 0.002, 0.012 + note / 2500, 0.03)
        elif voice == "clap":
            y = band(self.rng.normal(size=len(t)), 650, 7400) * (
                0.4 * window(t, 0.002, 0.05, 0.08)
                + window(t, 0.004, 0.02, 0.015)
                + 0.65 * window(t - 0.012, 0.004, 0.022, 0.02)
            )
            y += 0.32 * np.sin(t * PI2 * 188) * window(t, 0.002, 0.029, 0.06)
        elif voice == "sub":
            y = np.tanh(
                np.sin(ph) + 0.17 * np.sin(2 * ph + 0.1) + 0.09 * np.sin(3 * ph)
            ) * window(t, 0.019, 2.9, 0.32)
        elif voice == "bass":
            y = (
                np.sin(ph)
                + 0.44 * np.sin(2 * ph - 0.15)
                + np.exp(-t / 0.07)
                * sum(0.7 / k * np.cos(ph * k + 0.2) for k in range(3, 7))
            )
            y = np.tanh(1.27 * y) * window(t, 0.008, 0.126, 0.041)
        elif voice == "saw":
            y = sum(
                np.sin(ph * k + 0.09 * k) * np.exp(-t * (0.45 + k * 1.65)) / k
                for k in range(1, 14)
            ) * rise(t / 0.013)
        elif voice == "silk":
            y = (
                np.sin(ph * 0.998)
                + np.sin(ph * 1.002)
                + 0.62 * np.sin(ph * 2 + 0.5)
                + 0.16 * np.sin(ph * 3)
            ) * window(t, 0.048, 0.68, 0.24)
        elif voice == "reed":
            y = np.tanh(
                np.sin(ph + 0.18 * np.sin(t * 9.4))
                + 0.33 * np.sin(ph * 3 + 0.16)
                + 0.19 * np.sin(ph * 2)
            ) * window(t, 0.19, 1.56, 0.46)
        elif voice == "rhodes":
            y = (
                np.sin(ph + 0.86 * np.sin(ph * 2.001) * np.exp(-t / 0.23))
                + 0.14 * np.sin(ph * 3.006)
            ) * window(t, 0.008, 1.19, 0.38)
        elif voice in ("pluck", "pluck2"):
            amount = 0.65 if voice == "pluck" else 1.54
            y = (
                np.sin(ph + amount * np.exp(-t / 0.057) * np.sin(2 * ph + 0.7))
                + 0.2 * np.sin(ph * 2)
            ) * window(t, 0.009, 0.102 if voice == "pluck" else 0.17, 0.06)
        else:
            raise ValueError(voice)
        return (y / max(np.std(y[: SR // 7]), np.max(abs(y)) / 8)).astype("f")

    def put(self, layer, voice, note, start, beats, vol, pan=0, soft=0):
        if beats <= 0 or vol < 0 or abs(pan) > 1:
            raise ValueError(f"Invalid note envelope for {voice}")
        dur = beats * self.beat
        y = self.voice(voice, int(note))[: round(dur * SR)].copy()
        if len(y) < 8:
            return
        f = min(len(y) // 3, round(SR * min(0.26, dur * 0.3)))
        a = min(len(y) // 3, round(SR * max(0.001, soft)))
        y[:a] *= rise(np.linspace(0, 1, a))
        y[-f:] *= rise(np.linspace(1, 0, f))
        send(
            self.layers[layer],
            y,
            start * self.beat,
            vol * self.rng.uniform(0.91, 1.08),
            pan,
        )

    def chord(self, notes, start, duration, g, shade):
        t = axis(duration * self.beat)
        rng = self.rng
        env = rise(t / (duration * self.beat * 0.34)) * rise(
            (t[-1] - t) / (duration * self.beat * 0.42)
        )
        for j, key in enumerate(notes):
            for v in [-1, 1]:
                f = hz(key)
                phase = (
                    PI2 * f * (1 + v * rng.uniform(0.00055, 0.0028)) * t
                    + PI2 * rng.random()
                    + 0.31
                    * np.sin(PI2 * rng.uniform(0.12, 0.26) * t + PI2 * rng.random())
                )
                y = 0.9 * np.sin(phase) + shade * (
                    0.35 * np.sin(2 * phase)
                    + 0.18 * np.sin(3 * phase + 0.48)
                    + 0.098 * np.sin(4 * phase)
                    + 0.08 * np.sin(5 * phase)
                )
                send(
                    self.layers["pad"],
                    y * env,
                    start * self.beat,
                    g * (1 - 0.084 * j),
                    v * rng.uniform(0.32, 0.76),
                )

    def field(self, voice, offset=0, low=110, high=11200, loop=False):
        _, x = self.sample(voice)
        start = round(offset * SR)
        x = band(x[start : start + len(self.t)], low, high)
        if loop:
            cross = SR * 4
            while len(x) < len(self.t):
                fade = rise(np.arange(cross) / cross)[:, None]
                x = np.concatenate(
                    [x[:-cross], x[-cross:] * (1 - fade) + x[:cross] * fade, x[cross:]]
                )
        x = x[: len(self.t)]
        x[:SR] *= rise(np.arange(SR) / SR)[:, None]
        x[-2 * SR :] *= rise(np.arange(2 * SR)[::-1] / (2 * SR))[:, None]
        send(self.layers["texture"], level(x, 0.1))

    def finish(self, weights, mod, duck, echo, reverb, tone, wow=False):
        l = self.layers
        t = self.t
        pos = np.mod(t + 0.014, self.beat)
        dip = (
            rise(pos / 0.014)
            * np.exp(-np.maximum(pos - 0.014, 0) / 0.14)
            * rise((self.beat - pos) / 0.05)
        )
        pump = 1 - duck * dip
        swell = 0.93 + 0.06 * np.sin(t * 0.24 + 0.1) + 0.028 * np.cos(t * 0.45)
        l["pad"] = band(l["pad"], 118, 3300)
        l["lead"] = band(l["lead"], 120, tone)
        l["keys"] = band(l["keys"], 87, tone)
        l["low"] = band(l["low"], 26, 970)
        for (name, bus), weight in zip(l.items(), weights, strict=True):
            if weight > 0 and rms(bus) < 1e-6:
                raise RuntimeError(f"Empty {name} bus")
            if weight == 0:
                bus.fill(0)
            else:
                # A quiet phrase should stay quiet even when separated by long rests.
                level_in = max(rms(bus), np.max(abs(bus)) * 0.073)
                bus *= 0.001 * weight / max(level_in, 1e-6)
        l["low"] = envelope(l["low"], pump)
        if wow:
            idx = np.arange(len(t))
            for i in range(2):
                l["keys"][:, i] = np.interp(
                    idx + 17 * np.sin(t * 3.37) + 2 * np.sin(t * 15.2 + i),
                    idx,
                    l["keys"][:, i],
                )
        arp = l["lead"].copy()
        for i in range(1, 6):
            send(
                l["lead"],
                band(arp[:, ::-1] if i % 2 else arp, 260, 4300 / (i**0.51)),
                0.75 * self.beat * i,
                echo * 0.55 ** (i - 1),
            )
        wet = room(
            l["keys"] + l["lead"] + 0.64 * l["pad"] + 0.06 * l["drums"],
            self.rng,
            reverb,
        )
        bed = (
            l["pad"]
            + l["texture"]
            + l["keys"] * 0.34
            + l["lead"] * 0.56
            + level(wet, reverb * 0.0048)
        )
        bed = envelope(bed, swell * pump * (1 + mod * np.sin(PI2 * 16 * t + 0.15)))
        y = bed + l["keys"] * 0.66 + l["lead"] * 0.44 + l["drums"] + l["low"] + l["air"]
        y = band(y, 26, 16200)
        y = 0.84 * np.tanh(y * 1.55)
        return envelope(y, rise(t / 0.52) * rise((self.seconds - t) / 3.1))
