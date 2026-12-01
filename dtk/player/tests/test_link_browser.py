"""One headless, muted Chromium run of the link field: paste a YouTube link (download pad, then the song), paste it
again (cache hit), a Spotify track (its YouTube pick shown), a bad link (Spanish error, no job).
yt-dlp, Spotify and the models are faked (fake_link_process.py). Skipped when no Chromium is found."""
from __future__ import annotations

import json
import os
import shutil
import tempfile
import threading
import unittest
from pathlib import Path

from dtk.player.server import make_server

from .chrome import Chrome, find_chrome
from .test_link import SPOTIFY, YT, link_cmd


@unittest.skipUnless(find_chrome(), "no Chromium found (set DTK_CHROME)")
class LinkBrowserTest(unittest.TestCase):
    def setUp(self):
        os.environ["DTK_FAKE_DELAY"] = "0.4"
        self.lib = Path(tempfile.mkdtemp(prefix="dtk-linkbrowser-"))
        self.httpd = make_server(self.lib, 0, link_cmd)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.c = Chrome(find_chrome(), 1366, 768)
        self.c.goto(f"http://127.0.0.1:{self.httpd.server_address[1]}/")
        self.c.wait("!!document.querySelector('#songs .empty')", 15)

    def tearDown(self):
        os.environ.pop("DTK_FAKE_DELAY", None)
        self.c.close()
        self.httpd.shutdown()
        self.httpd.jobs.close()
        self.httpd.server_close()
        shutil.rmtree(self.lib)

    def paste(self, url):
        self.c.js(f"document.getElementById('link').value = {json.dumps(url)}")
        self.c.js("document.getElementById('linkform').requestSubmit()")

    def test_paste_youtube_again_spotify_and_a_bad_link(self):
        c = self.c
        self.assertEqual(c.js("document.getElementById('link').placeholder"), "Pega un enlace de YouTube o Spotify")
        self.paste(YT)
        # the job row gets a download pad before the five stages
        self.assertEqual(c.wait("document.querySelectorAll('#jobs .job .stages li').length", 10), 6)
        self.assertEqual(c.js("document.querySelector('#jobs .job .stages li').textContent"), "Descarga")
        c.wait("!!document.querySelector('#songs .song') && !document.querySelector('#jobs .job')", 30)
        self.assertEqual(c.js("document.querySelector('#songs .song b').textContent"), "Vídeo abcdefghijk")
        self.assertIn("de YouTube", c.js("document.querySelector('#songs .song .meta').textContent"))
        self.assertEqual(c.js("document.getElementById('link').value"), "")

        self.paste("https://youtu.be/abcdefghijk")
        c.wait("document.getElementById('status').textContent.includes('ya estaba')", 10)
        self.assertEqual(c.js("document.querySelectorAll('#jobs .job').length"), 0)

        self.paste(SPOTIFY)
        c.wait("!!document.querySelector('#jobs .job .pick a')", 20)
        self.assertIn("Vídeo elegido", c.js("document.querySelector('#jobs .job .pick').textContent"))
        c.wait("document.querySelectorAll('#songs .song').length === 2 && !document.querySelector('#jobs .job')", 30)
        row = "[...document.querySelectorAll('#songs .song')].find((r) => r.querySelector('b').textContent === 'Tema de prueba')"
        self.assertIn("audio de YouTube: «Vídeo elegido»", c.js(f"{row}.querySelector('.meta').textContent"))

        self.paste("https://open.spotify.com/album/" + "3" * 22)
        c.wait("document.getElementById('linkmsg').dataset.state === 'error'", 10)
        self.assertIn("álbumes", c.js("document.getElementById('linkmsg').textContent"))
        self.assertEqual(c.js("document.querySelectorAll('#jobs .job').length"), 0)

        self.paste("https://www.youtube.com/watch?v=privateVid1")
        c.wait("!!document.querySelector('#jobs .job[data-state=error]')", 20)
        self.assertTrue(c.js("document.querySelector('#jobs .job .err').textContent").startswith("Este vídeo es privado"))


if __name__ == "__main__":
    unittest.main()
