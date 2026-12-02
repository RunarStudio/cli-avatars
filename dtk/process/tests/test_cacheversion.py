"""Cache versions: an entry written by an older stage version is redone, only that stage and the ones it feeds."""
from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from dtk.process import Stage, process
from dtk.process.pipeline import STAGES, stale


class CacheVersionTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.mp3 = self.dir / "song.mp3"
        self.mp3.write_bytes(b"not really audio")
        self.calls = []

    def tearDown(self):
        self.tmp.cleanup()

    def stage(self, name, version=1, inputs=()):
        def run(mp3, song):
            self.calls.append(name)
            (song / f"{name}.txt").write_text(name)
            return {}
        return Stage(name, (f"{name}.txt",), run, version, inputs)

    def stages(self, b_version=1):
        return (self.stage("a", inputs=("mp3",)), self.stage("b", b_version, ("a",)), self.stage("c", inputs=("b",)),
                self.stage("d", inputs=("a",)))

    def run_pipeline(self, src=None, **kw):
        return process(src or self.mp3, self.dir / "lib", log=lambda *_: None, **kw)

    def test_meta_records_each_stage_version(self):
        meta = json.loads((self.run_pipeline(stage_list=self.stages(2)) / "meta.json").read_text())
        self.assertEqual({k: v["version"] for k, v in meta["stages"].items()}, {"a": 1, "b": 2, "c": 1, "d": 1})

    def test_older_version_redoes_that_stage_and_what_it_feeds(self):
        self.run_pipeline(stage_list=self.stages(1))
        self.calls.clear()
        self.run_pipeline(stage_list=self.stages(2))
        self.assertEqual(self.calls, ["b", "c"])
        self.run_pipeline(stage_list=self.stages(2))
        self.assertEqual(self.calls, ["b", "c"])

    def test_entry_without_versions_counts_as_version_1(self):
        song = self.run_pipeline(stage_list=self.stages(1))
        meta = json.loads((song / "meta.json").read_text())
        for info in meta["stages"].values():
            del info["version"]
        self.assertEqual(stale(meta, self.stages(1)), [])
        self.assertEqual(stale(meta, self.stages(2)), ["b", "c"])

    def test_stages_not_yet_run_are_not_stale(self):
        self.assertEqual(stale({"stages": {"a": {}}}, self.stages(2)), [])

    def test_song_folder_redoes_without_the_mp3(self):
        song = self.run_pipeline(stage_list=self.stages(1))
        self.mp3.unlink()
        self.calls.clear()
        self.assertEqual(self.run_pipeline(song, stage_list=self.stages(2)), song)
        self.assertEqual(self.calls, ["b", "c"])
        self.assertEqual(json.loads((song / "meta.json").read_text())["source"], "song.mp3")

    def test_song_folder_refuses_a_stage_that_needs_the_mp3(self):
        song = self.run_pipeline(stage_list=self.stages(1))
        self.mp3.unlink()
        (song / "a.txt").unlink()
        with self.assertRaisesRegex(FileNotFoundError, "a needs the MP3"):
            self.run_pipeline(song, stage_list=self.stages(1))

    def test_score_stage_version_is_past_the_tempo_octave_fix(self):
        meta = {"stages": {s.name: {} for s in STAGES}}
        self.assertEqual(stale(meta), ["score", "lyrics"])


if __name__ == "__main__":
    unittest.main()
