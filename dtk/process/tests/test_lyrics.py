"""Lyrics stage glue: whisper segments to lyrics.json and the stage wiring, with a fake faster-whisper (no model)."""
from __future__ import annotations

import json
import sys
import tempfile
import types
import unittest
from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace as NS
from unittest import mock

import numpy as np

from dtk.process import STAGES, process
from dtk.process import stages


def seg(*words):
    return NS(words=[NS(word=w, start=s, end=e) for w, s, e in words])


class LyricLinesTest(unittest.TestCase):
    def test_one_line_per_segment_with_rounded_word_times(self):
        lines = stages.lyric_lines([seg((" Hello", 1.234, 1.5), (" world", 1.6, 2.0049)), seg((" again", 3.0, 3.4))])
        self.assertEqual(lines, [
            {"t": 1.23, "e": 2.0, "words": [{"w": "Hello", "t": 1.23, "e": 1.5}, {"w": "world", "t": 1.6, "e": 2.0}]},
            {"t": 3.0, "e": 3.4, "words": [{"w": "again", "t": 3.0, "e": 3.4}]},
        ])

    def test_blank_words_and_empty_segments_dropped(self):
        self.assertEqual(stages.lyric_lines([seg((" ", 0.0, 0.1)), NS(words=None), seg()]), [])


class LyricsStageTest(unittest.TestCase):
    def test_stage_writes_lyrics_json_from_the_vocal_stem(self):
        calls = {}

        class FakeModel:
            def __init__(self, size, **kw):
                calls["model"] = (size, kw)

            def transcribe(self, audio, **kw):
                calls["audio"], calls["kw"] = audio, kw
                return iter([seg((" la", 0.5, 0.8))]), NS(language="es")

        fake = types.ModuleType("faster_whisper")
        fake.WhisperModel = FakeModel
        decoded = {"vocals.wav": np.full(16000, 0.1, dtype=np.float32)}
        with tempfile.TemporaryDirectory() as d, mock.patch.dict(sys.modules, {"faster_whisper": fake}), \
                mock.patch.object(stages, "_mono_16k", side_effect=lambda p: decoded[p.name]):
            song = Path(d)
            info = stages.lyrics(song / "song.mp3", song)
            self.assertEqual(json.loads((song / "lyrics.json").read_text(encoding="utf-8")),
                             [{"t": 0.5, "e": 0.8, "words": [{"w": "la", "t": 0.5, "e": 0.8}]}])
        self.assertIs(calls["audio"], decoded["vocals.wav"])
        self.assertEqual(calls["model"][0], stages.WHISPER_MODEL)
        self.assertTrue(calls["kw"]["word_timestamps"])
        self.assertEqual((info["language"], info["lines"]), ("es", 1))

    def test_lyrics_is_the_last_cached_stage(self):
        self.assertEqual((STAGES[-1].name, STAGES[-1].outputs), ("lyrics", ("lyrics.json",)))

    def test_cached_song_runs_only_the_lyrics_stage(self):
        ran = []

        def fake(st):
            def run(mp3, song):
                ran.append(st.name)
                for f in st.outputs:
                    (song / f).parent.mkdir(parents=True, exist_ok=True)
                    (song / f).write_text(st.name)
            return replace(st, run=run)

        with tempfile.TemporaryDirectory() as d:
            mp3 = Path(d) / "a.mp3"
            mp3.write_bytes(b"x")
            stage_list = tuple(map(fake, STAGES))
            process(mp3, Path(d) / "lib", stage_list=stage_list[:-1], log=lambda *_: None)
            ran.clear()
            process(mp3, Path(d) / "lib", stage_list=stage_list, log=lambda *_: None)
        self.assertEqual(ran, ["lyrics"])


if __name__ == "__main__":
    unittest.main()
