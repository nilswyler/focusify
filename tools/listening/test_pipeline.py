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
