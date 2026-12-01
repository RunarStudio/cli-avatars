"""Tempo octave: a backbeat tracked at double or half speed still comes out with the snare on 2 and 4."""
from __future__ import annotations

import unittest

from dtk.core import Hit, score_from, tempo_map, to_alphatex
from dtk.core.tests.make_fixtures import HATS16, ROCK, ROCK_CRASH, build

SPEC = dict(bpm=100, bars=[ROCK_CRASH, HATS16, ROCK, HATS16] * 2, jitter=0.005)


def song():
    """(hits, true beats, true downbeats, expected grid) of an 8-bar 100 BPM backbeat."""
    truth, hits, beats, downs, grid = build(SPEC, 7)
    beats = beats + [2 * beats[-1] - beats[-2]]
    return [Hit(h["time"], h["piece"], h["velocity"]) for h in hits], beats, downs, "\n".join(grid) + "\n"


def doubled(beats, downs, lead=0):
    """The tracker at double speed: a beat between every two, two bars per bar, `lead` extra tracked bars first."""
    fast = [x for a, b in zip(beats, beats[1:]) for x in (a, (a + b) / 2)] + [beats[-1]]
    fast_downs = [x for a, b in zip(downs, downs[1:] + [beats[-1]]) for x in (a, (a + b) / 2)]
    step = fast[1] - fast[0]
    for _ in range(4 * lead):
        fast.insert(0, fast[0] - step)
    return fast, [fast[4 * i] for i in range(lead)] + fast_downs


def backbeat_share(score) -> float:
    """Share of snare hits on the beat at beats 2 and 4 of their bar."""
    on = total = 0
    for bar in score.bars:
        for i, beat in enumerate(bar.beats):
            for j, slot in enumerate(beat.slots):
                if "snare" in slot:
                    total += 1
                    on += j == 0 and i in (1, 3)
    return on / total


class Octave(unittest.TestCase):
    def check(self, score, want):
        self.assertEqual(score.grid_text(), want)
        self.assertEqual(backbeat_share(score), 1.0)
        self.assertTrue(all(len(bar.beats) == 4 for bar in score.bars))
        self.assertAlmostEqual(tempo_map(score)["bars"][1]["bpm"], 100, delta=1.5)
        self.assertIn("\\tempo 100\n", to_alphatex(score))

    def test_true_grid_is_kept(self):
        hits, beats, downs, want = song()
        self.check(score_from(hits, beats, downs), want)

    def test_grid_at_double_speed_is_halved(self):
        hits, beats, downs, want = song()
        self.check(score_from(hits, *doubled(beats, downs)), want)

    def test_grid_at_half_speed_is_doubled(self):
        hits, beats, downs, want = song()
        self.check(score_from(hits, beats[::2], downs[::2]), want)

    def test_halved_grid_starts_the_bar_on_the_kick(self):
        hits, beats, downs, want = song()
        # one empty tracked bar before the song: pairing from it would put the kick and crash on beat 3
        self.check(score_from(hits, *doubled(beats, downs, lead=1)), want)

    def test_no_snare_keeps_the_tracked_grid(self):
        beats = [0.5 * i for i in range(33)]
        score = score_from([Hit(t, "kick") for t in beats[:-1:2]], beats, beats[::4])
        self.assertEqual(len(score.beats), 32)

    def test_32nd_notes_of_a_halved_grid_are_written(self):
        hits, beats, downs, _ = song()
        fast, fast_downs = doubled(beats, downs)
        # a 16th at the tracked speed is a 32nd once halved
        extra = [Hit(fast[9] + (fast[10] - fast[9]) / 4, "hihat_closed", 80)]
        score = score_from(sorted(hits + extra, key=lambda h: h.time), fast, fast_downs)
        self.assertEqual(score.beats[4].division, 8)
        self.assertIn(".32", to_alphatex(score))


if __name__ == "__main__":
    unittest.main()
