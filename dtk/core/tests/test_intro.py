"""Intro: the bars before the first drum hit are one marked multi-bar rest; the tempo map keeps every bar."""
from __future__ import annotations

import unittest

from dtk.core import Hit, score_from, tempo_map, to_alphatex


def song(intro_bars: int):
    """32 beats at 120 BPM, kick and snare from bar `intro_bars + 1`."""
    beats = [0.5 * i for i in range(33)]
    start = 4 * intro_bars
    hits = [Hit(beats[k], "kick" if k % 2 == 0 else "snare") for k in range(start, 32)]
    return score_from(hits, beats, beats[::4])


class Intro(unittest.TestCase):
    def test_empty_bars_before_the_drums_are_one_marked_rest(self):
        score = song(3)
        tex = to_alphatex(score)
        bars = tex.split(".\n", 1)[1].split("|\n")
        self.assertTrue(bars[0].startswith('\\track "Drums" { multiBarRest } \\instrument percussion'))
        self.assertIn('r.4 {txt "Intro · 3 compases"}', bars[0])
        self.assertEqual(tex.count("{txt"), 1)
        self.assertTrue(all(b.strip() == "r.4 r.4 r.4 r.4" for b in bars[1:3]))
        self.assertIn("K.4", bars[3])
        self.assertEqual(len(tempo_map(score)["bars"]), 8)

    def test_one_empty_bar_says_compas(self):
        self.assertIn('{txt "Intro · 1 compás"}', to_alphatex(song(1)))

    def test_drums_from_bar_one_have_no_intro(self):
        tex = to_alphatex(song(0))
        self.assertNotIn("{txt", tex)
        self.assertNotIn("multiBarRest", tex)


if __name__ == "__main__":
    unittest.main()
