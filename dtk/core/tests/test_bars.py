"""Bars from unreliable trackers: downbeats on every beat, noisy or missing, and sections tracked at 4x tempo."""
from __future__ import annotations

import unittest

from dtk.core import Hit, build_grid, score_from

BEATS = [0.5 * i for i in range(33)]  # 8 bars of 4/4 at 120 BPM


def sizes(score):
    return [len(bar.beats) for bar in score.bars]


def kicks(times):
    return [Hit(t, "kick") for t in times]


class Bars(unittest.TestCase):
    def test_downbeat_on_every_beat_makes_4_4_bars(self):
        self.assertEqual(sizes(score_from(kicks(BEATS[:-1]), BEATS, BEATS)), [4] * 8)

    def test_noisy_downbeats_make_4_4_bars(self):
        downs = [BEATS[i] for i in (0, 1, 3, 4, 5, 7, 8, 10, 11, 12, 13, 15, 16, 17, 19, 20, 22, 23, 24, 26, 27, 29, 31)]
        self.assertEqual(sizes(score_from(kicks(BEATS[:-1]), BEATS, downs)), [4] * 8)

    def test_missing_downbeats_make_4_4_bars(self):
        self.assertEqual(sizes(score_from(kicks(BEATS[:-1]), BEATS, [])), [4] * 8)
        self.assertEqual(build_grid(BEATS, [], 0.0, 15.9).bars(), [(4 * i, 4) for i in range(8)])

    def test_stray_downbeat_makes_no_one_beat_bar(self):
        downs = sorted(BEATS[::4] + [BEATS[9]])
        self.assertEqual(sizes(score_from(kicks(BEATS[:-1]), BEATS, downs)), [4] * 8)

    def test_section_tracked_at_four_times_tempo_keeps_the_song_beat(self):
        tracked = BEATS[:9] + [4.0 + 0.125 * i for i in range(1, 32)] + BEATS[16:]  # 16ths tracked as beats in bars 3-4
        score = score_from(kicks(BEATS[:-1]), tracked, BEATS[::4])
        self.assertEqual(sizes(score), [4] * 8)
        self.assertEqual([b.time for b in score.beats], BEATS[:-1])


if __name__ == "__main__":
    unittest.main()
