"""Song links: a YouTube or Spotify track link becomes a song through the same pipeline; yt-dlp and Spotify faked."""
from __future__ import annotations

import json
import tempfile
import unittest
from functools import partial
from pathlib import Path

from dtk.process import Stage, process
from dtk.process.fetch import LinkError, fetch_link, link_key

from .fake_ytdlp import PICK, FakeYDL, fake_get

YT = "https://www.youtube.com/watch?v=abcdefghijk"
SPOTIFY = "https://open.spotify.com/track/" + "1" * 22


class LinkKeyTest(unittest.TestCase):
    def test_youtube_forms_share_one_key(self):
        for url in (YT, "https://youtu.be/abcdefghijk?t=3", "https://m.youtube.com/watch?v=abcdefghijk&list=PLx",
                    "https://music.youtube.com/watch?v=abcdefghijk", "https://www.youtube.com/shorts/abcdefghijk",
                    "  youtube.com/watch?feature=share&v=abcdefghijk "):
            self.assertEqual(link_key(url), "youtube:abcdefghijk", url)

    def test_spotify_track_forms_share_one_key(self):
        for url in (SPOTIFY, SPOTIFY + "?si=xyz", "https://open.spotify.com/intl-es/track/" + "1" * 22,
                    "spotify:track:" + "1" * 22):
            self.assertEqual(link_key(url), "spotify:track:" + "1" * 22, url)

    def test_unsupported_links_explain_in_spanish(self):
        cases = {"https://open.spotify.com/playlist/" + "3" * 22: "listas",
                 "https://open.spotify.com/album/" + "3" * 22: "álbumes",
                 "https://www.youtube.com/playlist?list=PLabc": "listas",
                 "https://example.com/cancion.mp3": "YouTube o Spotify",
                 "https://www.youtube.com/watch?v=short": "YouTube o Spotify",
                 "no es un enlace": "YouTube o Spotify"}
        for url, words in cases.items():
            with self.assertRaises(LinkError, msg=url) as cm:
                link_key(url)
            self.assertIn(words, str(cm.exception), url)


class LinkImportTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.lib = Path(self.tmp.name) / "lib"
        self.lib.mkdir()
        self.calls, self.lines = [], []
        FakeYDL.searches.clear()

    def tearDown(self):
        self.tmp.cleanup()

    def stage(self, name, inputs):
        def run(audio, song):
            self.calls.append((name, audio.read_bytes()))
            (song / f"{name}.txt").write_text(name)
            return {}
        return Stage(name, (f"{name}.txt",), run, 1, inputs)

    def run_link(self, url, **kw):
        stages = (self.stage("a", ("mp3",)), self.stage("b", ("a",)))
        return process(url, self.lib, stage_list=stages, log=self.lines.append,
                       fetch=partial(fetch_link, ydl=FakeYDL, get=fake_get), **kw)

    def downloads(self):
        p = self.lib / ".downloads"
        return p.read_text().split() if p.exists() else []

    def meta(self, song):
        return json.loads((song / "meta.json").read_text())

    def test_youtube_link_downloads_and_runs_the_pipeline(self):
        song = self.run_link(YT)
        self.assertEqual(self.calls, [("a", b"audio of abcdefghijk"), ("b", b"audio of abcdefghijk")])
        meta = self.meta(song)
        self.assertEqual((meta["source"], meta["title"], meta["links"]), ("audio.webm", "Vídeo abcdefghijk", ["youtube:abcdefghijk"]))
        self.assertEqual(meta["link"], {"url": YT, "video": YT, "video_title": "Vídeo abcdefghijk"})
        self.assertTrue((song / "audio.webm").is_file())
        self.assertEqual(list((self.lib / ".incoming").iterdir()), [])
        self.assertIn("download: 50%", self.lines)
        self.assertTrue(any(l.startswith("download: ") and l.endswith(" s") for l in self.lines), self.lines)

    def test_spotify_track_searches_youtube_and_shows_the_pick(self):
        song = self.run_link(SPOTIFY)
        self.assertEqual(FakeYDL.searches, ['ytsearch1:"Grupo Falso Tema de prueba"'])
        meta = self.meta(song)
        self.assertEqual((meta["title"], meta["artist"]), ("Tema de prueba", "Grupo Falso"))
        self.assertEqual(sorted(meta["links"]), sorted(["spotify:track:" + "1" * 22, f"youtube:{PICK}"]))
        self.assertEqual(meta["link"]["video"], f"https://www.youtube.com/watch?v={PICK}")
        self.assertIn(f"picked: https://www.youtube.com/watch?v={PICK} Vídeo elegido", self.lines)

    def test_same_link_twice_is_a_cache_hit_without_download(self):
        first = self.run_link(YT)
        self.calls.clear()
        self.lines.clear()
        self.assertEqual(self.run_link("https://youtu.be/abcdefghijk"), first)
        self.assertEqual(self.calls, [])
        self.assertEqual(self.downloads(), ["abcdefghijk"])
        self.assertIn("download: cached", self.lines)

    def test_spotify_then_its_youtube_pick_is_one_song(self):
        song = self.run_link(SPOTIFY)
        self.assertEqual(self.run_link(f"https://youtu.be/{PICK}"), song)
        self.assertEqual(self.downloads(), [PICK])

    def test_bad_links_fail_in_spanish_and_leave_nothing(self):
        cases = {"https://www.youtube.com/watch?v=privateVid1": "privado",
                 "https://www.youtube.com/watch?v=goneVideo01": "no está disponible",
                 "https://open.spotify.com/track/" + "0" * 22: "Spotify",
                 "https://open.spotify.com/track/" + "2" * 22: "No encontré"}
        for url, words in cases.items():
            with self.assertRaises(LinkError, msg=url) as cm:
                self.run_link(url)
            self.assertIn(words, str(cm.exception), url)
        self.assertEqual([p.name for p in self.lib.iterdir() if not p.name.startswith(".")], [])
        self.assertEqual(list((self.lib / ".incoming").iterdir()), [])


if __name__ == "__main__":
    unittest.main()
