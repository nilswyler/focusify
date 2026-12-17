import hashlib
import tempfile
import unittest
from pathlib import Path

import discover
import numpy as np
from features import SR, analyze


class DiscoveryTests(unittest.TestCase):
    def test_excludes_nonapproved(self):
        title = "Vibes_soft_A4_v1_rr1_Main.wav"
        v = {
            "collection": "vcsl",
            "title": title,
            "url": "https://raw.githubusercontent.com/demo/sample.wav",
            "license": "CC0-1.0",
            "status": "candidate",
        }
        for edit in (
            {"status": "review-only"},
            {"license": "CC-BY-NC"},
            {"status": "metadata-only"},
        ):
            self.assertFalse(discover.pick([{**v, **edit}]))
        self.assertEqual([x["midi"] for x in discover.pick([v, v])], [69])
        self.assertEqual(discover.pitch("Cs3"), 49)

    def test_hash_before_use(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "clip"
            path.write_bytes(b"RIFFdemo")
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            self.assertEqual(discover.verify(path, {"sha256": digest}), digest)
            path.write_bytes(b"RIFFother")
            with self.assertRaises(ValueError):
                discover.verify(path, {"sha256": digest})
            with self.assertRaises(ValueError):
                discover.download("file:///tmp/other", path)

    def test_pulse_and_pitch(self):
        t = np.arange(SR * 13) / SR
        s = np.sin(2 * np.pi * 440 * t) * (0.3 + 0.05 * np.sin(2 * np.pi * 16 * t))
        result = analyze(np.column_stack((s, s)))
        self.assertEqual(result["peak_midi"], 69)
        self.assertAlmostEqual(result["pulse_hz"][0], 16, places=1)
        with self.assertRaises(ValueError):
            analyze(np.zeros((SR, 2)))


class ScoreTests(unittest.TestCase):
    def test_two_per_style(self):
        from score import BOOK

        self.assertEqual(len({style for style, _, _ in BOOK}), 15)
        pieces = [p for _, left, right in BOOK for p in [left, right]]
        self.assertEqual(len({p.title for p in pieces}), 30)
        for piece in pieces:
            self.assertRegex(piece.line, r"^[0-4]{16}$")
            self.assertRegex(piece.changes, r"^[1-7]+$")

    def test_drum_envelopes(self):
        from score import drums

        class Probe:
            rng = np.random.default_rng(0)

            def put(self, layer, voice, note, start, beats, vol, pan=0):
                if vol < 0 or beats < 0.1 or abs(pan) > 1:
                    raise ValueError("bad envelope")

        for g in (0, 1, 2, 3, 4, 5, 6, 7, 11, 12):
            for bar in range(4):
                drums(Probe(), g, bar, bar % 2, 0.8)


class ReviewTests(unittest.TestCase):
    def test_matching_style_and_research_limits(self):
        from review import TAGS, search
        from score import BOOK

        self.assertEqual(set(TAGS), {style for style, _, _ in BOOK})
        row = {
            "license": "https://creativecommons.org/licenses/by/3.0/",
            "status": "metadata-only",
            "title": "Bass",
            "tags": ["genre---electronic"],
            "creator": "One",
        }
        data = [
            row,
            dict(row, title="other bass"),
            dict(row, creator="Two", tags=["instrument---voice", "genre---techno"]),
            dict(
                row,
                creator="Three",
                license="https://creativecommons.org/licenses/by-nc/3.0/",
            ),
            dict(row, creator="Four", tags=["genre---techno", "genre---electronic"]),
        ]
        self.assertEqual(
            list(search(data, "bass", "Deep pulse", research=True)), [data[4], row]
        )
        self.assertFalse(list(search(data, "bass")))

    def test_partial_feedback_ignores_unrated(self):
        from review import read_ratings

        previews = {
            k: {"title": k, "style": "Deep pulse", "bpm": 120} for k in ("a", "b")
        }
        items = [
            {"id": k, "title": k, "stars": stars, "note": ""}
            for k, stars in zip(previews, (4, 0))
        ]
        data = {"collection": "focusify.listening.1", "tracks": items}
        self.assertEqual(
            read_ratings(data, previews), [(4, "Deep pulse", [(4, "a", 120, "")])]
        )
        for invalid in (
            dict(items[1], id="a"),
            dict(items[1], stars=True),
            dict(items[1], stars=6),
        ):
            with self.assertRaises(ValueError):
                read_ratings(dict(data, tracks=[items[0], invalid]), previews)
