import unittest

import numpy as np
from voices import voice


class VoiceTests(unittest.TestCase):
    def test_shared_pitch_and_stable_balance_with_distinct_spectra(self):
        phase = np.arange(44100) * (2 * np.pi * 220 / 44100)
        x = voice(phase, 220, 44100, 47)
        power = np.mean(x.reshape(10, -1, 2) ** 2, axis=1)
        np.testing.assert_allclose(power, 0.5, atol=1e-5)
        spectrum = np.abs(np.fft.rfft(x, axis=0))
        self.assertTrue(np.all(spectrum.argmax(axis=0) == 220))
        self.assertGreater(abs(spectrum[440, 0] - spectrum[440, 1]), 100)
        self.assertGreater(np.corrcoef(x.T)[0, 1], 0.4)
        self.assertLess(np.corrcoef(x.T)[0, 1], 0.85)
        self.assertGreater(np.std(x.mean(axis=1)), 0.6)

    def test_render_blocks_and_low_sample_rate(self):
        p = np.linspace(-6.0, 20.0, 4000)
        x = voice(p, 180, 24000, 1)
        pieces = [voice(part, 180, 24000, 1) for part in np.array_split(p, 13)]
        np.testing.assert_array_equal(x, np.concatenate(pieces))
        top = voice(p, 9000, 24000, 2)
        np.testing.assert_array_equal(top[:, 0], top[:, 1])
