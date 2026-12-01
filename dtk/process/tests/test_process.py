"""Glue tests: ADTOF mapping, library hashing, stage cache skip and the score stage, without running any model."""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from dtk.core import PIECES, load_hits
from dtk.process import ADTOF_PIECES, Stage, peaks_to_hits, process, sha256_of
from dtk.process.mapping import ADTOF_LABELS
from dtk.process.stages import score


class MappingTest(unittest.TestCase):
    def test_every_adtof_class_maps_to_a_core_piece(self):
        self.assertEqual(set(ADTOF_PIECES), set(ADTOF_LABELS))
        self.assertTrue(set(ADTOF_PIECES.values()) <= set(PIECES))

    def test_peaks_to_hits_sorted_with_velocity_from_activation(self):
        act = [[0.0] * 5 for _ in range(200)]
        act[50][0], act[100][1], act[150][3] = 1.0, 0.5, 0.0
        hits = peaks_to_hits({38: [1.0], 35: [0.5], 42: [1.5], 47: [], 49: []}, act, fps=100)
        self.assertEqual([(h["time"], h["piece"], h["velocity"]) for h in hits],
                         [(0.5, "kick", 127), (1.0, "snare", 64), (1.5, "hihat_closed", 1)])

    def test_peaks_to_hits_without_activations(self):
        self.assertEqual(peaks_to_hits({49: [2.0]}), [{"time": 2.0, "piece": "crash", "velocity": 100}])

    def test_hits_load_in_core(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "events.json"
            p.write_text(json.dumps({"hits": peaks_to_hits({35: [0.5], 47: [1.0]})}))
            self.assertEqual([h.piece for h in load_hits(p)], ["kick", "tom_mid"])


class PipelineTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.mp3 = self.dir / "song.mp3"
        self.mp3.write_bytes(b"not really audio")
        self.calls = []

    def tearDown(self):
        self.tmp.cleanup()

    def stage(self, name, output):
        def run(mp3, song):
            self.calls.append(name)
            (song / output).write_text(name)
            return {"tool": name}
        return Stage(name, (output,), run)

    def run_pipeline(self, **kw):
        stages = (self.stage("a", "a.txt"), self.stage("b", "b.txt"))
        return process(self.mp3, self.dir / "lib", stage_list=stages, log=lambda *_: None, **kw)

    def test_song_folder_is_the_sha256(self):
        song = self.run_pipeline()
        self.assertEqual(song, self.dir / "lib" / sha256_of(self.mp3))
        self.assertEqual(len(song.name), 64)

    def test_second_run_skips_every_stage(self):
        self.run_pipeline()
        self.run_pipeline()
        self.assertEqual(self.calls, ["a", "b"])

    def test_force_reruns(self):
        self.run_pipeline()
        self.run_pipeline(force=True)
        self.assertEqual(self.calls, ["a", "b", "a", "b"])

    def test_missing_output_reruns_only_that_stage(self):
        song = self.run_pipeline()
        (song / "b.txt").unlink()
        self.run_pipeline()
        self.assertEqual(self.calls, ["a", "b", "b"])

    def test_output_without_meta_entry_reruns(self):
        song = self.run_pipeline()
        meta = json.loads((song / "meta.json").read_text())
        del meta["stages"]["a"]
        (song / "meta.json").write_text(json.dumps(meta))
        self.run_pipeline()
        self.assertEqual(self.calls, ["a", "b", "a"])

    def test_meta_has_timings_and_info(self):
        meta = json.loads((self.run_pipeline() / "meta.json").read_text())
        self.assertEqual(meta["source"], "song.mp3")
        self.assertEqual(meta["stages"]["a"]["tool"], "a")
        self.assertIsInstance(meta["stages"]["b"]["seconds"], float)

    def test_score_stage_writes_core_outputs(self):
        song = self.dir / "s"
        song.mkdir()
        hits = peaks_to_hits({35: [0.5, 1.5], 38: [1.0, 2.0], 42: [0.5, 1.0, 1.5, 2.0]})
        (song / "events.json").write_text(json.dumps({"hits": hits}))
        (song / "beats.json").write_text(json.dumps({"beats": [0.5, 1.0, 1.5, 2.0], "downbeats": [0.5]}))
        with open(self.dir / "out.txt", "w") as out:
            sys.stdout, saved = out, sys.stdout
            try:
                score(self.mp3, song)
            finally:
                sys.stdout = saved
        for name in ("score.alphatex", "score.mid", "tempo.json"):
            self.assertTrue((song / name).stat().st_size > 0, name)
        self.assertIn('"song"', (song / "score.alphatex").read_text())


class ImportTest(unittest.TestCase):
    def test_cached_reopen_loads_no_model_library(self):
        code = "import sys, dtk.process.__main__; print(sorted({'torch', 'demucs', 'beat_this', 'adtof_pytorch'} & set(sys.modules)))"
        out = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=True,
                             cwd=Path(__file__).resolve().parents[3]).stdout.strip()
        self.assertEqual(out, "[]")


if __name__ == "__main__":
    unittest.main()
