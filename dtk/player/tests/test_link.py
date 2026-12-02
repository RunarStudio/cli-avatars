"""Library routes for song links: paste a YouTube or Spotify link, see the download and the pick, reopen from cache,
clear Spanish errors; `dtk process` runs with yt-dlp, Spotify and the models faked."""
from __future__ import annotations

import json
import sys
import tempfile
import threading
import unittest
from pathlib import Path

from dtk.player.server import make_server

from dtk.process.tests.fake_ytdlp import PICK

from . import test_library

YT = "https://www.youtube.com/watch?v=abcdefghijk"
SPOTIFY = "https://open.spotify.com/track/" + "1" * 22


def link_cmd(src, library):
    return [sys.executable, "-m", "dtk.player.tests.fake_link_process", str(src), "--library", str(library)]


class LinkRoutesTest(unittest.TestCase):
    base = test_library.LibraryRoutesTest
    tearDown, request, listing, wait_idle, runs = base.tearDown, base.request, base.listing, base.wait_idle, base.runs

    def setUp(self):
        self.lib = Path(tempfile.mkdtemp(prefix="dtk-link-"))
        self.httpd = make_server(self.lib, 0, link_cmd)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.port = self.httpd.server_address[1]

    def paste(self, url, **headers):
        return self.request("POST", "/api/songs", json.dumps({"url": url}).encode(),
                            {"Content-Type": "application/json", "Origin": f"http://127.0.0.1:{self.port}", **headers})

    def downloads(self):
        p = self.lib / ".downloads"
        return p.read_text().split() if p.exists() else []

    def test_youtube_link_is_downloaded_processed_and_listed(self):
        status, body = self.paste(YT)
        self.assertEqual(status, 202)
        self.assertEqual((body["job"]["name"], body["job"]["link"]), (YT, True))
        self.assertEqual(self.wait_idle(), [])
        [song] = self.listing()["songs"]
        self.assertEqual((song["title"], song["link"]["video"]), ("Vídeo abcdefghijk", YT))
        self.assertEqual(self.downloads(), ["abcdefghijk"])
        self.assertEqual(list((self.lib / ".incoming").iterdir()), [])

    def test_same_link_twice_reopens_from_cache_without_download(self):
        self.paste(YT)
        self.wait_idle()
        [song] = self.listing()["songs"]
        status, again = self.paste("https://youtu.be/abcdefghijk?si=x")
        self.assertEqual((status, again), (200, {"id": song["id"], "cached": True}))
        self.assertEqual((self.downloads(), self.runs()), (["abcdefghijk"], [YT]))

    def test_spotify_track_lists_its_title_and_the_youtube_pick(self):
        self.paste(SPOTIFY)
        self.assertEqual(self.wait_idle(), [])
        [song] = self.listing()["songs"]
        self.assertEqual((song["title"], song["artist"]), ("Tema de prueba", "Grupo Falso"))
        self.assertEqual(song["link"], {"url": SPOTIFY, "video": f"https://www.youtube.com/watch?v={PICK}",
                                        "video_title": "Vídeo elegido"})

    def test_unsupported_link_is_refused_in_spanish_without_a_job(self):
        status, body = self.paste("https://open.spotify.com/playlist/" + "3" * 22)
        self.assertEqual(status, 400)
        self.assertIn("listas", body["error"])
        self.assertEqual((self.listing()["jobs"], self.runs()), ([], []))

    def test_private_video_fails_with_a_spanish_error(self):
        sid = self.paste("https://www.youtube.com/watch?v=privateVid1")[1]["id"]
        [job] = self.wait_idle()
        self.assertEqual((job["id"], job["state"]), (sid, "error"))
        self.assertTrue(job["error"].startswith("Este vídeo es privado"), job["error"])
        self.assertEqual(self.request("DELETE", f"/api/songs/{sid}")[0], 204)
        self.assertEqual(self.listing(), {"songs": [], "jobs": []})

    def test_link_refusals(self):
        self.assertEqual(self.paste(YT, Origin="http://evil.example")[0], 403)
        self.assertEqual(self.request("POST", "/api/songs", b"{nope", {"Content-Type": "application/json"})[0], 400)
        self.assertEqual(self.runs(), [])


if __name__ == "__main__":
    unittest.main()
