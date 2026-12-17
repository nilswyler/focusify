import unittest

import numpy as np
from stereo import RATE, measure


class SourceTests(unittest.TestCase):
    def setUp(self):
        self.t = np.arange(4 * RATE) / RATE
        self.x = np.sin(2 * np.pi * self.t * 400)
        self.y = np.sin(2 * np.pi * self.t * 1000)

    def check_pair(self, left, right, channels=2):
        return measure([np.column_stack((left, right))], channels)

    def test_dual_mono_and_low_separation(self):
        self.assertEqual(self.check_pair(self.x, self.x, 1)["check"], "mono")
        self.assertEqual(self.check_pair(self.x, self.x)["check"], "identical channels")
        self.assertEqual(
            self.check_pair(self.x, self.x + self.y * 0.02)["check"], "narrow"
        )
        self.assertEqual(
            self.check_pair(self.x, self.x * 0)["check"], "one silent channel"
        )
        self.assertEqual(
            self.check_pair(self.x, -self.x)["check"], "check mono compatibility"
        )
        with self.assertRaises(ValueError):
            self.check_pair(self.x * 0, self.x * 0)

    def test_changing_balance_is_separate_from_width(self):
        steady = self.check_pair(self.x, self.y)
        self.assertEqual(steady["balanceSpanDb"], 0)
        self.assertEqual(steady["sideMidDb"], 0)
        shift = np.sin(self.t * np.pi) * 0.4
        moving = self.check_pair(self.x * (1 + shift), self.x * (1 - shift))
        self.assertGreater(moving["balanceSpanDb"], 10)
        self.assertLess(moving["sideMidDb"], steady["sideMidDb"])
