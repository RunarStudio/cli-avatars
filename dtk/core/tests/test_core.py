"""Golden, round-trip, MIDI, tempo-map and F1 tests on the synthetic fixtures."""
from __future__ import annotations

import io
import json
import os
import re
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

from dtk.core import (PIECES, Hit, build_grid, f1, f1_per_piece, grid_of, load_beats, load_hits, merge_close, quantize,
                      score_from, tempo_map, to_alphatex, to_midi)
from dtk.core.__main__ import main
from dtk.core.model import Bar, Beat, Score
from dtk.core.tempo import bar_tempos
from dtk.core.tests.make_fixtures import FIXTURES, HERE, build

UPDATE = os.environ.get("DTK_UPDATE_GOLDEN") == "1"


def load(name):
    d = HERE / name
    return d, score_from(load_hits(d / "events.json"), *load_beats(d / "beats.json"))


def read_midi(data: bytes) -> list[tuple[float, int, int]]:
    """(seconds, note, velocity) of every channel-10 note-on, following the tempo events."""
    ppq = int.from_bytes(data[12:14], "big")
    i, end, tick, sec, us, last, out = 22, len(data), 0, 0.0, 500000, 0, []
    while i < end:
        delta = 0
        while True:
            b = data[i]; i += 1
            delta = (delta << 7) | (b & 0x7F)
            if b < 0x80:
                break
        tick += delta
        sec += (tick - last) * us / 1e6 / ppq
        last = tick
        if data[i] == 0xFF:
            kind, size = data[i + 1], data[i + 2]
            if kind == 0x51:
                us = int.from_bytes(data[i + 3:i + 6], "big")
            i += 3 + size
        else:
            if data[i] == 0x99:
                out.append((sec, data[i + 1], data[i + 2]))
            i += 3
    return out


def printed(score):
    """The score on the timeline of its printed tempo markings, from 0 s."""
    t, bars = 0.0, []
    for bar, bpm in zip(score.bars, bar_tempos(score)):
        beats = []
        for b in bar.beats:
            beats.append(Beat(t, 60 / bpm, b.division, b.slots))
            t += 60 / bpm
        bars.append(Bar(beats, bar.pickup))
    return Score(bars)


class Golden(unittest.TestCase):
    def test_grid_and_alphatex(self):
        for name in FIXTURES:
            with self.subTest(name):
                d, score = load(name)
                self.assertEqual(score.grid_text(), (d / "expected.grid").read_text())
                tex = to_alphatex(score)
                if UPDATE:
                    (d / "score.alphatex").write_text(tex)
                self.assertEqual(tex, (d / "score.alphatex").read_text())

    def test_round_trip(self):
        for name in FIXTURES:
            with self.subTest(name):
                _, score = load(name)
                again = quantize(score.hits(), grid_of(score))
                self.assertEqual(again.grid_text(), score.grid_text())
                self.assertEqual(to_alphatex(again), to_alphatex(score))
                self.assertEqual([b.division for b in again.beats], [b.division for b in score.beats])

    def test_f1_against_truth(self):
        for seed, (name, spec) in enumerate(FIXTURES.items()):
            with self.subTest(name):
                truth = [Hit(t, p) for t, p, in build(spec, seed)[0]]
                for piece, (_, _, f) in f1_per_piece(truth, load(name)[1].hits()).items():
                    self.assertEqual(f, 1.0, piece)


class Pieces(unittest.TestCase):
    def test_shuffle_beats_are_triplets_and_mixed_bar_switches(self):
        _, score = load("shuffle")
        self.assertEqual([b.division for b in score.bars[2].beats], [3, 3, 4, 4])

    def test_pickup_bar(self):
        _, score = load("pickup")
        self.assertTrue(score.bars[0].pickup)
        self.assertEqual(len(score.bars[0].beats), 1)
        self.assertIn("\\ts 1 4 S.16 S.16 S.16 S.16 |\n\\ts 4 4", to_alphatex(score))

    def test_drift_follows_beats(self):
        _, score = load("drift")
        bpms = [bar.bpm for bar in score.bars]
        self.assertLess(bpms[0], 98.5)
        self.assertGreater(bpms[-1], 101.5)
        self.assertIn("\\tempo", to_alphatex(score).split(".\n", 1)[1])

    def test_flam_and_double_hit_merge(self):
        d, score = load("flam")
        raw = load_hits(d / "events.json")
        merged = merge_close(raw)
        self.assertEqual(sum(h.piece == "snare" for h in merged), 4)
        self.assertEqual(sum(h.piece == "kick" for h in merged), 6)
        self.assertTrue(all(h.velocity == 100 for h in merged if h.piece == "snare"))

    def test_empty_pickup_is_dropped(self):
        score = score_from([Hit(1.0, "kick")], [0.5, 1.0, 1.5, 2.0, 2.5, 3.0], [1.0])
        self.assertFalse(score.bars[0].pickup)
        self.assertEqual(score.bars[0].start, 1.0)

    def test_grid_without_downbeats_extends_both_ways(self):
        g = build_grid([1.0, 1.5, 2.0], [], 0.4, 2.6)
        self.assertEqual(g.times[0], 0.0)
        self.assertEqual(g.bar_starts, [0, 2])
        self.assertEqual(len(g.times) - 1, 6)


class Outputs(unittest.TestCase):
    def test_midi_matches_score_times(self):
        for name in FIXTURES:
            with self.subTest(name):
                _, score = load(name)
                notes = read_midi(to_midi(score))
                score = printed(score)
                self.assertEqual(len(notes), len(score.hits()))
                for piece, (_, gm) in PIECES.items():
                    want = sorted((h.time, h.velocity) for h in score.hits() if h.piece == piece)
                    got = sorted((t, v) for t, n, v in notes if n == gm)
                    self.assertEqual([v for _, v in got], [v for _, v in want], piece)
                    for (t, _), (ht, _) in zip(got, want):
                        self.assertAlmostEqual(t, ht, delta=0.001)

    def test_tempo_map(self):
        _, score = load("pickup")
        m = tempo_map(score)
        self.assertEqual(m["offset_s"], round(score.bars[0].start, 6))
        self.assertTrue(m["bars"][0]["pickup"])
        self.assertEqual([b["tick"] for b in m["beats"]], [960 * i for i in range(len(m["beats"]))])
        self.assertEqual(m["bars"][1]["tick"], 960)

    def test_cli(self):
        d = HERE / "rock"
        with tempfile.TemporaryDirectory() as out, redirect_stdout(io.StringIO()):
            self.assertEqual(main(["score", str(d / "events.json"), str(d / "beats.json"), "-o", out]), 0)
            self.assertEqual(Path(out, "score.alphatex").read_text(), (d / "score.alphatex").read_text())
            self.assertEqual(Path(out, "score.mid").read_bytes()[:4], b"MThd")
            self.assertEqual(json.loads(Path(out, "tempo.json").read_text())["ppq"], 960)


def midi_tempos(data: bytes) -> list[tuple[int, int]]:
    """(tick, microseconds per quarter) of every tempo event."""
    i, tick, out = 22, 0, []
    while i < len(data):
        delta = 0
        while True:
            b = data[i]; i += 1
            delta = (delta << 7) | (b & 0x7F)
            if b < 0x80:
                break
        tick += delta
        if data[i] == 0xFF:
            if data[i + 1] == 0x51:
                out.append((tick, int.from_bytes(data[i + 3:i + 6], "big")))
            i += 3 + data[i + 2]
        else:
            i += 3
    return out


class Tempo(unittest.TestCase):
    def test_steady_song_gets_one_tempo_marking(self):
        d = HERE / "steady110"  # beats of the synthetic 110 BPM song of T2090, ±1 BPM per bar
        score = score_from(load_hits(d / "events.json"), *load_beats(d / "beats.json"))
        self.assertEqual(to_alphatex(score).count("\\tempo"), 1)
        self.assertIn("\\tempo 110\n", to_alphatex(score))
        self.assertEqual(len(midi_tempos(to_midi(score))), 1)
        beats = load_beats(d / "beats.json")[0]
        want = beats[beats.index(score.bars[0].start):]
        self.assertEqual([b["time_s"] for b in tempo_map(score)["beats"]][:len(want)], want)

    def test_real_tempo_change_is_written(self):
        beats = [0.5 + 0.6 * i for i in range(16)] + [0.5 + 0.6 * 16 + 0.5 * i for i in range(16)]
        score = score_from([Hit(t, "kick") for t in beats], beats, beats[::4])
        tex = to_alphatex(score)
        self.assertEqual(tex.count("\\tempo"), 2)
        self.assertIn("\\tempo 120 K.4", tex)
        self.assertEqual([t for t, _ in midi_tempos(to_midi(score))], [0, 16 * 960])

    def test_missed_beats_are_filled(self):
        beats = [0.5 * i for i in range(33)]
        tracked = [t for i, t in enumerate(beats) if i not in (5, 9, 10, 13, 22)]
        score = score_from([Hit(t, "kick") for t in beats[:-1]], tracked, beats[::4])
        self.assertEqual([len(bar.beats) for bar in score.bars], [4] * 8)
        self.assertEqual(to_alphatex(score).count("\\tempo"), 1)

    def test_half_time_section_splits_into_bars(self):
        beats = [0.5 * i for i in range(49)]
        tracked = beats[:17] + beats[18:33:2] + beats[33:]  # tracker at half tempo for bars 4-7
        downs = beats[:17:4] + [12.0] + beats[32::4]
        score = score_from([Hit(t, "kick") for t in beats[:-1]], tracked, downs)
        self.assertEqual([len(bar.beats) for bar in score.bars], [4] * 12)
        self.assertEqual(to_alphatex(score).count("\\tempo"), 1)

    def test_drift_writes_fewer_markings_of_at_least_two_bpm(self):
        _, score = load("drift")
        tempos = [int(t) for t in re.findall(r"\\tempo (\d+)", to_alphatex(score))]
        self.assertGreater(len(tempos), 1)
        self.assertLess(len(tempos), len(score.bars))
        self.assertTrue(all(abs(b - a) >= 2 for a, b in zip(tempos, tempos[1:])))


class F1(unittest.TestCase):
    def test_tolerance_and_one_to_one(self):
        self.assertEqual(f1([1.0, 2.0], [1.04, 2.06]), (0.5, 0.5, 0.5))
        self.assertEqual(f1([1.0], [0.99, 1.01])[:2], (0.5, 1.0))
        self.assertEqual(f1([], []), (1.0, 1.0, 1.0))
        self.assertEqual(f1([1.0], [])[2], 0.0)


if __name__ == "__main__":
    unittest.main()
