"""The library says "con letra" only when lyrics.json holds lines: an instrumental writes an empty list."""
from __future__ import annotations

import shutil
import tempfile
import unittest
from pathlib import Path

from dtk.player.server import Library

from .fixture import SONG_ID, make_song


class LyricsFlagTest(unittest.TestCase):
    def setUp(self):
        self.lib = Path(tempfile.mkdtemp(prefix="dtk-lyrics-"))
        make_song(self.lib)

    def tearDown(self):
        shutil.rmtree(self.lib)

    def lyrics(self):
        return Library(self.lib).songs()[0]["lyrics"]

    def test_lines_mean_lyrics(self):
        self.assertTrue(self.lyrics())

    def test_empty_list_means_no_lyrics(self):
        (self.lib / SONG_ID / "lyrics.json").write_text("[]")
        self.assertFalse(self.lyrics())


if __name__ == "__main__":
    unittest.main()
