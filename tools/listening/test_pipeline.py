from unittest.mock import patch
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
            with patch.dict(discover.PINS, {"clip.wav": digest}):
                self.assertEqual(discover.verify(path, {"file": "clip.wav"}), digest)
                path.write_bytes(b"RIFFother")
                with self.assertRaises(ValueError):
                    discover.verify(path, {"file": "clip.wav"})
            with self.assertRaises(ValueError):
                discover.download("file:///tmp/other", path)

    def test_audio_provenance_and_redirects(self):
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder) / "sample.wav"
            p.write_bytes(b"RIFFdemo")
            claimed = hashlib.sha256(p.read_bytes()).hexdigest()
            with self.assertRaises(ValueError):
                discover.verify(p, {"blob": "unlisted", "sha256": claimed})
            with self.assertRaises(ValueError):
                discover.fetch(Path(folder), {"file": "../sample.wav"})
            with self.assertRaises(ValueError):
                discover.CheckedRedirect().redirect_request(
                    None, None, 302, "", {}, "https://example.org/other"
                )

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


class RecordingTests(unittest.TestCase):
    def test_ratings_use_credits_from_the_library(self):
        from review import read_ratings

        recordings = {"a": {"title": "A", "style": "Drone", "artist": "Composer"}}
        export = {
            "collection": "focusify.recordings.1",
            "tracks": [
                {
                    "id": "a",
                    "title": "A",
                    "stars": 4,
                    "artist": "Untrusted",
                    "note": "smooth",
                }
            ],
        }
        self.assertEqual(
            read_ratings(export, recordings),
            [(4, "Drone", [(4, "A", "Composer", "smooth")])],
        )
        export["collection"] = "focusify.listening.1"
        with self.assertRaises(ValueError):
            read_ratings(export, recordings)

        arrangements = {"a": dict(recordings["a"], variant="arrangement")}
        session = dict(export, collection="focusify.arrangement.1")
        self.assertEqual(read_ratings(session, arrangements)[0][0], 4)
        with self.assertRaises(ValueError):
            read_ratings(session, recordings)

        for variant in (None, "width", "motion", "voices"):
            recordings["a"].update(stereo={}, variant=variant)
            for key in ("headphones", "width", "motion", "voices"):
                export["collection"] = f"focusify.{key}.1"
                if (variant or "headphones") == key:
                    self.assertEqual(read_ratings(export, recordings)[0][0], 4)
                else:
                    with self.assertRaises(ValueError):
                        read_ratings(export, recordings)

    def test_allowlist(self):
        import recordings

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "original.flac"
            source.write_bytes(b"fixture")
            item = {
                "id": "one",
                "artist": "Test",
                "title": "Track",
                "style": "Piano",
                "kind": "Music",
                "source": "https://example.org/music",
                "moods": ["Calm"],
                "activities": ["Focus"],
                "original": source.name,
                "license": "CC0-1.0",
                "sha256": recordings.digest(source),
            }
            recordings.validate([item], root)
            for patch in [
                {"license": "NC"},
                {"moods": "Calm"},
                {"activities": ["Driving"]},
                {"activities": ["Sleep", "Sleep"]},
                {"source": "file:///local"},
                {"id": "../escape"},
                {"sha256": "bad"},
                {"original": "../bad"},
            ]:
                with self.assertRaises(ValueError):
                    recordings.validate([{**item, **patch}], root)
            with self.assertRaises(ValueError):
                recordings.validate([item, dict(item, id="two")], root)

    def test_searchable_output(self):
        import sqlite3

        import recordings

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            rows = [
                {
                    "id": "key",
                    "artist": "Artist",
                    "title": "Title",
                    "kind": "Music",
                    "style": "Piano",
                    "seconds": 1800,
                    "kbps": 128,
                    "file": "media/key.mp3",
                    "source": "https://example.org/",
                    "sourceSha256": "hash1",
                    "sha256": "hash2",
                    "license": "CC0-1.0",
                    "moods": ["Calm", "Chill"],
                    "activities": ["Focus", "Relax"],
                }
            ]
            recordings.index(root, rows)
            db = sqlite3.connect(root / "catalog.sqlite")
            try:
                self.assertEqual(
                    [("Artist", 128)],
                    db.execute(
                        "SELECT artist,kbps FROM tracks JOIN moods USING(id) JOIN activities USING(id) WHERE mood='Calm' AND activity='Relax'"
                    ).fetchall(),
                )
            finally:
                db.close()
            self.assertIn("media/key.mp3", (root / "Focusify.m3u8").read_text())

    def test_private_files_stay_out_and_changed_audio_fails(self):
        import zipfile

        import pack
        import recordings

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ["index.html", "CREDITS.txt", "LICENSES.txt", "ratings.json"]:
                (root / name).write_text("fixture")
            (root / "media").mkdir()
            audio = root / "media/key.mp3"
            audio.write_bytes(b"fixture")
            item = {
                "id": "key",
                "artist": "Artist",
                "title": "Title",
                "kind": "Music",
                "style": "Piano",
                "seconds": 1800,
                "kbps": 128,
                "file": "media/key.mp3",
                "source": "https://example.org/",
                "sourceSha256": "hash1",
                "sha256": recordings.digest(audio),
                "license": "CC0-1.0",
                "moods": ["Calm"],
                "activities": ["Focus"],
            }
            recordings.index(root, [item])
            archive = root / "test.zip"
            pack.pack(root, archive, True)
            with zipfile.ZipFile(archive) as z:
                self.assertEqual(len(z.namelist()), 7)
                self.assertFalse(any("ratings" in n for n in z.namelist()))
                self.assertEqual(
                    z.read("Focusify Recordings/media/key.mp3"), audio.read_bytes()
                )
            (root / "stereo").mkdir()
            ref = root / "stereo/key.mp3"
            ref.write_bytes(b"reference")
            item["stereo"] = {
                "file": "stereo/key.mp3",
                "sha256": recordings.digest(ref),
            }
            recordings.index(root, [item])
            self.assertEqual(len(list(pack.recording_files(root))), 2)
            item["stereo"]["file"] = "stereo/../ratings.json"
            recordings.index(root, [item])
            with self.assertRaises(ValueError):
                list(pack.recording_files(root))
            del item["stereo"]
            recordings.index(root, [item])
            audio.write_bytes(b"other")
            with self.assertRaises(ValueError):
                pack.pack(root, root / "other.zip", True)


class ContinuityTests(unittest.TestCase):
    def test_mix_length_is_inclusive(self):
        from continuity import in_range

        for seconds in [900, 1500, 1800]:
            self.assertTrue(in_range(seconds))
        for seconds in [899.999, 1800.001]:
            self.assertFalse(in_range(seconds))

    def test_level_and_texture_are_independent(self):
        from continuity import changes

        power = np.zeros((100, 8))
        power[:, 2] = 1
        power[50:, 2] = 4
        report = changes(power)
        self.assertAlmostEqual(report["levelChangeDb"]["largest"], 6.0206, places=3)
        self.assertEqual(report["levelChangeDb"]["cueSeconds"], 50)
        self.assertEqual(report["bandShareChange"]["largest"], 0)

        power[50:, 2] = 0
        power[50:, 4] = 1
        report = changes(power)
        self.assertEqual(report["levelChangeDb"]["largest"], 0)
        self.assertEqual(report["bandShareChange"]["largest"], 1)
        self.assertEqual(report["bandShareChange"]["cueSeconds"], 50)

    def test_gradual_changes_and_fades(self):
        from continuity import changes

        power = np.linspace(1, 4, 120)[:, None]
        power[:10] = power[-10:] = 0
        self.assertLess(changes(power)["levelChangeDb"]["largest"], 0.5)
        with self.assertRaises(ValueError):
            changes(np.zeros((120, 8)))

    def test_stereo_does_not_cancel(self):
        from continuity import RATE, bands

        x = np.sin(2 * np.pi * 200 * np.arange(RATE) / RATE)
        levels = bands(np.column_stack([x, -x]))
        self.assertEqual(levels.shape, (1, 8))
        self.assertEqual(levels.argmax(), 2)
