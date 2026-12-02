"""The library lists a song's audio length, as the player measures it (shortest stem), not where its tab ends."""
from __future__ import annotations

import json
import shutil
import tempfile
import unittest
from pathlib import Path

from dtk.player.server import Library

from .fixture import BARS, BEAT, OFFSET, make_song


class DurationTest(unittest.TestCase):
    def setUp(self):
        self.lib = Path(tempfile.mkdtemp(prefix="dtk-duration-"))
        self.song = make_song(self.lib)

    def tearDown(self):
        shutil.rmtree(self.lib)

    def test_seconds_is_the_audio_length(self):
        tab_end = json.loads((self.song / "tempo.json").read_text())["end_s"]
        audio = OFFSET + BARS * 4 * BEAT + 1
        self.assertLess(tab_end, audio)
        self.assertAlmostEqual(Library(self.lib).songs()[0]["seconds"], audio, places=3)
