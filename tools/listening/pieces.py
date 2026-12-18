"""Original scores and mix settings, paired by style."""

from dataclasses import dataclass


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
