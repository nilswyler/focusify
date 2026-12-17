"""Two separately scored arrangements for each of fifteen musical styles."""

from dataclasses import dataclass

import numpy as np
from sound import Studio, axis, band, send, window


@dataclass(frozen=True)
class Piece:
    title: str
    bpm: int
    key: int
    changes: str
    line: str
    detail: str


BOOK = [
    (
        "Deep pulse",
        Piece(
            "Blue Orbit",
            120,
            45,
            "64156413",
            "0213201241203121",
            "A low, rolling bass line under muted chord echoes.",
        ),
        Piece(
            "Vector Field",
            116,
            41,
            "62416425",
            "0142302102312042",
            "Short syncopated synths against a softer four-beat kick.",
        ),
    ),
    (
        "Atmospheric electronica",
        Piece(
            "Polar Drift",
            125,
            45,
            "1265",
            "0321432012403421",
            "A wide, suspended synth cloud over a quiet running pulse.",
        ),
        Piece(
            "Quiet Voltage",
            108,
            43,
            "64255146",
            "0240312431402201",
            "Glass-like plucks and a slow swell of bowed strings.",
        ),
    ),
    (
        "Melodic house",
        Piece(
            "Gold Coast",
            122,
            40,
            "61452645",
            "0423320131432041",
            "A warm offbeat bass and bright, opening chords.",
        ),
        Piece(
            "Aperture",
            126,
            42,
            "46254165",
            "2021041302413221",
            "A darker chord cycle with a bouncing filtered sequence.",
        ),
    ),
    (
        "Downtempo",
        Piece(
            "Tidal Pool",
            100,
            41,
            "1616",
            "2132041403123421",
            "A floating synth figure over a low, relaxed break.",
        ),
        Piece(
            "Dusk Relay",
            92,
            43,
            "62516435",
            "0421123013024203",
            "Electric piano, clipped rims and a rubbery bass.",
        ),
    ),
    (
        "Liquid breaks",
        Piece(
            "Current Lines",
            164,
            44,
            "64154621",
            "0132134204312010",
            "Soft fast breaks with smooth, sustained sub-bass.",
        ),
        Piece(
            "Rain Runner",
            172,
            38,
            "62453641",
            "2031042123021342",
            "Skittering percussion with a cool piano afterimage.",
        ),
    ),
    (
        "Synthwave",
        Piece(
            "Night Express",
            96,
            36,
            "64156435",
            "0130421320410214",
            "Octave bass, a gated snare and a drifting analog wash.",
        ),
        Piece(
            "Tail Lights",
            111,
            39,
            "41654265",
            "2010243101243013",
            "Slowly opening synth brass and a narrow, bright arpeggio.",
        ),
    ),
    (
        "Lo-fi beats",
        Piece(
            "Pencil Marks",
            78,
            41,
            "25164136",
            "2103132402124123",
            "A slightly unsteady electric piano and soft vinyl-like air.",
        ),
        Piece(
            "Late Checkout",
            84,
            38,
            "36254125",
            "1023132120314102",
            "Muted nylon strings over a relaxed, dusty beat.",
        ),
    ),
    (
        "Jazzhop",
        Piece(
            "Corner Table",
            88,
            43,
            "25163625",
            "3201423012140321",
            "Vibraphone replies to swung electric piano chords.",
        ),
        Piece(
            "After Hours",
            76,
            40,
            "42513625",
            "2102143104123201",
            "Sparse piano voicings with roomy percussion and a walking bass.",
        ),
    ),
    (
        "Felt piano",
        Piece(
            "Morning Pages",
            68,
            38,
            "16454125",
            "0213412314231402",
            "Low broken chords and a soft upper-register response.",
        ),
        Piece(
            "Paper Lantern",
            81,
            44,
            "64253145",
            "2103214310232413",
            "Light repeating piano figures and long decays.",
        ),
    ),
    (
        "Acoustic guitar",
        Piece(
            "Cedar Room",
            82,
            43,
            "14651245",
            "0213231231024313",
            "Finger-picked nylon strings and a faint bass drone.",
        ),
        Piece(
            "Warm Glass",
            94,
            38,
            "61542615",
            "1202312041302143",
            "Steel-string accents above gently rolling guitar chords.",
        ),
    ),
    (
        "Neoclassical",
        Piece(
            "Ink and Snow",
            88,
            41,
            "64251645",
            "0123231241203213",
            "A piano ostinato beneath a small moving string section.",
        ),
        Piece(
            "Linden Walk",
            72,
            45,
            "14653145",
            "0213142123024312",
            "Measured harp arpeggios and a legato string answer.",
        ),
    ),
    (
        "Cinematic",
        Piece(
            "Low Horizon",
            92,
            39,
            "64156243",
            "0102124303124201",
            "Slow bowed chords growing over a dark, measured pulse.",
        ),
        Piece(
            "Daybreak",
            108,
            43,
            "41652415",
            "0312421021320431",
            "Piano accents and broad strings with a brighter rhythmic lift.",
        ),
    ),
    (
        "Organic percussion",
        Piece(
            "Bamboo Shade",
            102,
            41,
            "24156245",
            "0124102302131402",
            "Interlocking marimba and nylon guitar with a soft wood rim.",
        ),
        Piece(
            "Terra",
            114,
            42,
            "61452416",
            "2012410321431203",
            "A rounded mallet pattern with rippling harp accents.",
        ),
    ),
    (
        "Nature",
        Piece(
            "Rain on Linen",
            66,
            36,
            "14652145",
            "0123201324123012",
            "Close rainfall with a sparse felt piano.",
        ),
        Piece(
            "Canopy",
            76,
            45,
            "61456241",
            "0241302121031324",
            "A forest field recording under soft harp and airy chords.",
        ),
    ),
    (
        "Space ambient",
        Piece(
            "Blue Hour",
            60,
            40,
            "6154",
            "0213431023102341",
            "A slow harmonic drift, with distant bowed overtones.",
        ),
        Piece(
            "Far Side",
            56,
            41,
            "4621",
            "1204203140213124",
            "Deep suspended chords, soft metallic resonance and a trace of wind.",
        ),
    ),
]
MAJOR = [0, 2, 4, 5, 7, 9, 11]


def degree(i):
    return 12 * (i // 7) + MAJOR[i % 7]


def harmony(piece, ch):
    root = int(ch) - 1
    bass = (piece.key + degree(root) - 26) % 12 + 26
    chord = [piece.key + 12 + degree(root + i) for i in (0, 2, 4, 6, 8)]
    return bass, chord


def drums(s, g, b, alt, drive):
    hit = s.put
    pos = b * 4
    broken = g in (3, 4, 6, 7, 12)
    swing = 0.069 if g == 6 else 0.095 if g == 7 else 0.021 if g == 12 else 0
    kicks = [0, 1, 2, 3]
    snare = [1, 3]
    if g == 3:
        kicks = [0, 1.75, 2.5] if alt else [0, 2.5]
    if g == 4:
        kicks = [0, 2.5] if b % 4 != 3 else [0, 0.75, 2.25]
    if g == 5:
        kicks = [0, 2, 2.75] if not alt else [0, 1.5, 2, 3]
    if g == 6:
        kicks = [0, 1.67, 2.5] if b % 2 else [0, 2 + swing, 2.75]
    if g == 7:
        kicks = [0, 2.5] if alt else [0, 1.5, 2.75]
    if g == 11:
        kicks = [0, 2] if not alt else [0, 1.5, 2.5]
        snare = []
    if g == 12:
        kicks = [0, 1.5, 3] if alt else [0, 2.5]
        snare = [0.75, 1.75, 3.5]
    if g == 1:
        snare = []
    for i in kicks:
        hit(
            "drums",
            "jazzkick" if g == 7 else "kick",
            30 if g != 7 else 60,
            pos + i,
            1.35,
            0.33 if not i else 0.28,
        )
    for i in snare:
        voice = (
            "rim"
            if g == 12 or (g == 7 and alt)
            else "mute"
            if g in (6, 7)
            else "snare"
            if g in (4, 3)
            else "clap"
        )
        hit(
            "drums", voice, 60, pos + i + 0.018, 0.64, 0.059 if broken else 0.049, 0.055
        )
        if g == 5:
            hit("drums", "snare", 60, pos + i + 0.012, 0.45, 0.053, -0.13)
    if g == 11:
        return
    for i in range(16):
        light = i % 2 == 1
        if light and (not broken or (i + b) % 3 == 0 or drive < 0.54):
            continue
        v = "hat" if broken else "tick"
        if g == 7 and i % 4 == 2:
            v = "ride"
        if g == 12 and i % 4 == 0:
            continue
        hit(
            "drums",
            v,
            60 if broken else 24 if i % 4 == 2 else 4,
            pos + i * 0.25 + (swing if i % 4 == 2 else 0.005) + s.rng.random() * 0.009,
            0.6 if v == "ride" else 0.36,
            0.040 * [0.33, 0.26, 1, 0.29][i % 4] * drive,
            0.36 if i % 4 == 2 else -0.23,
        )
    if broken and (b % 2 or g == 4):
        hit("drums", "mute", 60, pos + 2.78, 0.26, 0.03 * drive, -0.24)


def pulse(s, g, b, alt, drive, bass, notes, fig):
    put = s.put
    x = b * 4
    if g in (0, 1, 2):
        # The synth and deep house versions share a beat but use different subdivisions.
        for i in range(16):
            if g == 2 and i % 4 not in ([1, 2] if alt else [2, 3]):
                continue
            if i % 4 == 0 and (b + i // 4) % 2:
                continue
            note = bass + (12 if (i + (2 if alt else 0)) % 8 == 7 else 0)
            put("low", "bass", note, x + i * 0.25, 0.74, [0.18, 0.52, 1, 0.61][i % 4])
        if g == 2:
            for j in [0.5, 1.5, 2.75, 3.5] if alt else [0.75, 2.25]:
                for k, n in enumerate(notes[:4]):
                    put(
                        "keys",
                        "silk" if alt else "saw",
                        n,
                        x + j,
                        1.42,
                        0.78 * drive,
                        (k - 1.5) * 0.34,
                    )
        elif g == 1 and alt:
            for k in [0, 2]:
                put(
                    "keys",
                    "strings",
                    notes[k],
                    x + 0.08 * k,
                    5.2,
                    0.62,
                    (-0.3 if k else 0.32),
                    0.5,
                )
        else:
            for j in [0.5, 2.5] if alt else [0.75, 2.5]:
                for k, n in enumerate(notes[1:4]):
                    put(
                        "keys",
                        "silk",
                        n,
                        x + j + 0.01 * k,
                        2,
                        0.71 * drive,
                        (1 - k) * 0.48,
                    )
        for i, k in enumerate(fig):
            if (g == 1 and alt or g == 2) and (i % 2 or (b % 3 == 1 and i == 4)):
                continue
            key = notes[k] - (12 if k >= 3 and b % 8 < 4 else 0)
            voice = "pluck2" if g == 2 or (g == 0 and alt) else "pluck"
            put(
                "lead",
                voice,
                key,
                x + i / 4 + 0.005 * s.rng.random(),
                1.25,
                [1, 0.43, 0.72, 0.4][i % 4] * drive,
                0.47 * np.sin(i * 2.18 + b * 0.6),
            )
    if g in (3, 4, 6, 7):
        pulse_times = {
            3: [0, 1.75, 2.5],
            4: [0, 2.5],
            6: [0, 1.7, 2.5],
            7: [0, 1, 2, 3],
        }[g]
        for j, at in enumerate(pulse_times):
            nextkey = (
                bass
                if not j
                else bass + (7 if j == 1 and g != 4 else 12 if j == 2 and g != 4 else 0)
            )
            if g == 7 and j == 3:
                nextkey = notes[1] - 24
            put(
                "low",
                "sub",
                nextkey,
                x + at,
                (pulse_times + [4])[j + 1] - at + 0.06,
                0.8 if j else 1,
            )
            if g == 7:
                put("low", "bass", nextkey + 12, x + at, 0.57, 0.4)
        chordvoice = {
            3: "rhodes" if alt else "silk",
            4: "felt" if alt else "silk",
            6: "nylon" if alt else "fm",
            7: "felt" if alt else "rhodes",
        }[g]
        times = {
            3: [0, 2.75],
            4: [0.5, 2.5],
            6: [0.1, 2.62] if alt else [0.09, 1.62, 3.06],
            7: [0, 1.61, 2.58] if b % 2 else [0.54, 2.06],
        }[g]
        for j, at in enumerate(times):
            for k, n in enumerate(notes[:4]):
                put(
                    "keys",
                    chordvoice,
                    n,
                    x + at + k * 0.029,
                    2.2 if j == 0 else 1.21,
                    (0.64 if j else 1) * (1 if k < 3 else 0.6),
                    0.18 * (k - 1.5),
                )
        for i, at in enumerate(
            [0.05, 0.75, 1.5, 2, 2.75, 3.5]
            if g == 4
            else [0.03, 0.6, 1.55, 2.1, 2.79, 3.55]
        ):
            if g != 4 and i not in ([1, 2, 5] if (b + alt) % 2 else [0, 3]):
                continue
            v = {
                3: "fm" if alt else "pluck",
                4: "pluck2",
                6: "vibes" if alt else "felt",
                7: "nylon" if alt else "vibes",
            }[g]
            pitch = notes[fig[i * 2]] + (12 if i == 3 and b % 4 == 1 else 0)
            put(
                "lead",
                v,
                pitch,
                x + at + (0.015 * s.rng.random()),
                1.9,
                0.83 * drive,
                (-1) ** i * 0.28,
            )
    if g == 5:
        for i in range(8):
            put(
                "low",
                "saw",
                bass + 12 * (i % 2 if not alt else i % 3 == 1),
                x + i * 0.5,
                0.54,
                0.92 if not i % 2 else 0.69,
            )
            if i % 2 == 0:
                put("low", "sub", bass, x + i * 0.5, 1.03, 0.64)
            put(
                "lead",
                "saw" if alt else "pluck2",
                notes[fig[i * 2]],
                x + i * 0.5,
                0.83,
                drive * (0.87 if i % 2 == 0 else 0.52),
                0.31 * (-1) ** i,
            )
        for k, n in enumerate(notes[:3]):
            put("keys", "reed", n, x + 0.07 * k, 4.6, 0.8, (-1) ** k * 0.44)


def acoustic(s, g, b, alt, drive, bass, notes, fig):
    x = b * 4
    put = s.put
    held = 4.52
    bass = bass + 12
    if g in (10, 11):
        for i, n in enumerate([bass + 12, notes[1], notes[2]]):
            put(
                "keys",
                "strings",
                n,
                x - 0.14 + 0.07 * i,
                held + 0.38,
                ([0.73, 0.5, 0.37] if alt else [0.79, 0.67, 0.42])[i],
                [-0.43, 0.45, 0.12][i],
                0.41,
            )
        if g == 11:
            put("low", "sub", bass - 12, x, 4.33, 0.68, 0, 0.22)
            for i in range(8):
                put(
                    "low",
                    "bass",
                    bass,
                    x + i * 0.5,
                    0.63,
                    (0.7 if not i % 2 else 0.45) * drive,
                )
        else:
            put("low", "felt", bass, x, 4.6, 0.75, -0.11)
        for i, k in enumerate(fig[:8]):
            if (g == 11 and not alt) and i % 2:
                continue
            put(
                "lead",
                "harp" if alt and g == 10 else "felt" if g == 10 or alt else "silk",
                notes[k],
                x + i * 0.5 + 0.019 * s.rng.random(),
                2.63,
                drive * (0.9 if not i % 2 else 0.62),
                0.27 * np.sin(i),
            )
    elif g in (8, 9):
        guitar = "steel" if alt else "nylon"
        voice = "felt" if g == 8 else guitar
        put("low", voice, bass, x, 4.7, 0.86, -0.17, 0.003)
        put("low", voice, bass + 7, x + (1.46 if alt else 2.05), 2.9, 0.55, -0.05)
        steps = (
            [0, 0.67, 1.33, 2, 2.67, 3.33]
            if (g == 8 and not alt)
            else np.arange(8) * 0.5
        )
        for i, at in enumerate(steps):
            k = fig[i] if alt else [0, 1, 2, 3, 2, 1, 2, 1][i]
            if g == 8 and not alt and b % 2 == 1 and i in (3, 5):
                continue
            put(
                "keys",
                voice,
                notes[k],
                x + at + s.rng.random() * 0.032,
                2.84,
                0.62 if i % 3 else 0.91,
                0.2 * (k - 2),
                0.002,
            )
        if b % 4 != 3:
            for i, at in enumerate([0.07, 2.54] if alt else [1.04, 2.71]):
                note = notes[fig[9 + i * 2]] + (12 if b % 4 == 1 else 0)
                put(
                    "lead",
                    ("felt" if g == 8 else "nylon" if alt else "steel"),
                    min(note, 83),
                    x + at,
                    3.2,
                    drive if not i else drive * 0.62,
                    0.28 if i else -0.29,
                    0.021,
                )
    elif g == 12:
        for i in (0, 1.5, 2.75):
            put("low", "sub", bass - 12 if i != 1.5 else bass - 5, x + i, 1.52, 0.9)
        for i, at in enumerate(
            [0, 0.75, 1.5, 2, 2.75, 3.5]
            if not alt
            else [0.25, 0.5, 1.25, 1.75, 2.5, 2.75, 3.5]
        ):
            put(
                "keys",
                "mallet",
                notes[fig[i]],
                x + at,
                1.8,
                0.74 + 0.29 * (i % 2),
                (-1) ** i * 0.39,
            )
        for i in (0, 1, 2, 3):
            put(
                "lead",
                "harp" if alt else "nylon",
                notes[fig[i + 8]],
                x + i + 0.49,
                1.83,
                drive,
                (-1) ** i * 0.24,
            )
    else:
        if b % 2 == 0:
            put("low", "sub", bass - 12, x - 0.18, 8.25, 1, 0, 0.61)
        if g == 13:
            for i, at in enumerate([0.04, 1.5, 2.68] if alt else [0.01, 2.25]):
                k = fig[(i + b * 2) % 16]
                put(
                    "keys",
                    "harp" if alt else "felt",
                    notes[k],
                    x + at,
                    4.5,
                    0.78 if i else 1,
                    (i - 1) * 0.31,
                    0.024,
                )
            if b % 2 == 0:
                put("lead", "silk", notes[1] + 12, x + 1.68, 4.6, 0.4, 0.33)
        if g == 14:
            for i in range(2):
                put(
                    "keys",
                    "strings" if not alt else "reed",
                    notes[2 * i],
                    x + 0.28 * i - 0.46,
                    5.43,
                    0.93,
                    (-1) ** i * 0.43,
                    1.34,
                )
            if b % 3 != 2:
                put(
                    "lead",
                    "vibes" if alt else "silk",
                    notes[fig[b % 16]],
                    x + 0.81,
                    4.6,
                    0.74,
                    0.48 * np.sin(b),
                    0.15,
                )


# RMS balance (thousandths) per layer, followed by tremolo, kick duck,
# echo send, room length in seconds and upper cutoff in Hz.
MIX = [
    ([76, 56, 39, 20, 20, 7, 0], 0.18, 0.49, 0.36, 4, 4850),
    ([42, 51, 29, 17, 19, 5, 35], 0.235, 0.36, 0.28, 5, 5100),
    ([79, 53, 37, 33, 19, 5, 0], 0.145, 0.54, 0.33, 3.4, 5400),
    ([54, 49, 29, 24, 13, 5, 37], 0.14, 0.36, 0.29, 3.6, 4800),
    ([62, 60, 37, 24, 15, 6, 0], 0.12, 0.29, 0.4, 4.4, 4400),
    ([65, 51, 41, 23, 19, 6, 0], 0.13, 0.43, 0.43, 3.9, 5800),
    ([51, 48, 18, 45, 19, 6, 0], 0.075, 0.26, 0.21, 2.5, 3200),
    ([42, 42, 12, 48, 21, 3, 0], 0.065, 0.23, 0.16, 2.7, 4600),
    ([0, 32, 18, 53, 21, 1, 0], 0.055, 0, 0.08, 4.9, 4300),
    ([0, 36, 15, 51, 20, 2, 0], 0.04, 0, 0.16, 3.2, 6800),
    ([0, 32, 21, 53, 32, 2, 0], 0.07, 0, 0.17, 4.8, 5400),
    ([32, 46, 37, 46, 24, 6, 0], 0.12, 0.19, 0.24, 5.1, 4500),
    ([46, 45, 32, 38, 29, 4, 0], 0.14, 0.29, 0.32, 3.7, 4800),
    ([0, 25, 34, 30, 11, 1, 28], 0.035, 0, 0.26, 5, 5300),
    ([0, 33, 52, 23, 12, 3, 0], 0.09, 0, 0.34, 6.1, 3250),
]


def compose(index, work):
    g, alt = divmod(index, 2)
    _genre, p, q = BOOK[g]
    piece = (p, q)[alt]
    bpm = piece.bpm
    bars = round(78 * bpm / 960) * 4
    if index == 2:
        bars = 40
    if index == 6:
        bars = 32
    s = Studio(work, bpm, bars, index)
    weights, mod, duck, echo, rt, tone = MIX[g]
    weights = list(weights)
    if alt:
        weights[4] *= 0.85
        weights[2] *= 1.19
        mod *= 0.84
        if g in (1, 3):
            weights[6] = 0
            weights[2] += 14
            weights[3] += 9
    if index == 2:
        s.field("steller", 76.8, 143, 5400)
    if index == 6:
        s.field("osmotic", 96, 150, 2700)
    if index == 26:
        s.field("rain-soft", 0, 180, 9400, True)
    if index == 27:
        s.field("nature-forest-day", 7, 210, 5100)
        weights[6] = 11
    if index == 29:
        s.field("wind-breeze", 0, 138, 5400, True)
        weights[6] = 13
    span = (
        10
        if index == 2
        else 2
        if index == 6
        else 4
        if g == 14
        else 2
        if g in (0, 1, 2, 4, 5, 11)
        else 1
    )
    for b in range(-span, bars):
        section = b // span
        ch = piece.changes[section % len(piece.changes)]
        bass, notes = harmony(piece, ch)
        if section % 4 == 3 and g not in (1, 3) and ch in "14":
            notes[3] -= 1
        drive = float(
            np.interp(
                b / bars,
                [0, 0.22, 0.43, 0.62, 0.84, 1],
                [0.59, 0.84, 0.94, 0.68, 1, 0.63],
            )
        )
        if b % span == 0:
            mids = [k - 12 if k > 70 else k for k in notes]
            if g == 14:
                mids[0] -= 12
            s.chord(
                mids,
                b * 4 - span * 0.91,
                span * 6.42,
                0.97 if section % 4 != 2 else 1.09,
                0.46 + drive * 0.44,
            )
        if b < 0:
            continue
        start = (b // 4 * 2 + (b % 2) * 8) % 16
        fig = [int(piece.line[(start + i) % 16]) for i in range(16)]
        if b % 4 == 3:
            fig[3:8] = fig[3:8][::-1]
        if weights[0]:
            drums(s, g, b, alt, drive)
        if g <= 7:
            pulse(s, g, b, alt, drive, bass, notes, fig)
        else:
            acoustic(s, g, b, alt, drive, bass, notes, fig)
        if b % 4 == 0:
            t = axis(10)
            for sign in [-1, 1]:
                y = band(
                    s.rng.normal(size=len(t)),
                    460 if g != 6 else 1480,
                    4000 if g != 6 else 8300,
                )
                send(
                    s.layers["air"],
                    y * window(t, 3.79, 4.9, 4.88),
                    b * 4 * s.beat - 3.8,
                    1,
                    0.88 * sign,
                )
    audio = s.finish(weights, mod, duck, echo, rt, tone, wow=g == 6)
    used = sorted(s.used)
    s.voice.cache_clear()
    return audio, used
