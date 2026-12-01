"""Server tests: library listing, the song file whitelist, static and vendor routes, Host check, loopback bind."""
from __future__ import annotations

import http.client
import json
import shutil
import tempfile
import threading
import unittest
from pathlib import Path

from dtk.player.server import Library, make_server

from .fixture import SONG_ID, make_song


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="dtk-server-")
        cls.lib = Path(cls.tmp)
        make_song(cls.lib)
        partial = cls.lib / ("a" * 64)                      # processing not finished: no stems
        partial.mkdir()
        (partial / "score.alphatex").write_text("x")
        (cls.lib / "notes").mkdir()                         # not a song id
        cls.httpd = make_server(cls.lib, 0)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()
        cls.port = cls.httpd.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        shutil.rmtree(cls.tmp)

    def get(self, path, host="127.0.0.1"):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        c.putrequest("GET", path, skip_host=True)
        c.putheader("Host", f"{host}:{self.port}")
        c.endheaders()
        r = c.getresponse()
        body = r.read()
        c.close()
        return r.status, r.getheader("Content-Type"), body

    def test_binds_loopback_only(self):
        self.assertEqual(self.httpd.server_address[0], "127.0.0.1")

    def test_library_lists_only_complete_songs(self):
        songs = Library(self.lib).songs()
        self.assertEqual([s["id"] for s in songs], [SONG_ID])
        self.assertEqual(songs[0]["title"], "synthetic")
        self.assertEqual((songs[0]["bars"], songs[0]["bpm"], songs[0]["lyrics"]), (6, 120, True))

    def test_missing_library_is_empty(self):
        self.assertEqual(Library(self.lib / "nope").songs(), [])

    def test_file_whitelist(self):
        lib = Library(self.lib)
        self.assertTrue(lib.file(SONG_ID, "stems/drums.wav"))
        for sid, name in ((SONG_ID, "events.json"), (SONG_ID, "../meta.json"), (SONG_ID, "stems/../meta.json"),
                          ("../" + SONG_ID, "meta.json"), ("F" * 64, "meta.json"), ("a" * 64, "lyrics.json")):
            self.assertIsNone(lib.file(sid, name), (sid, name))

    def test_api_songs(self):
        status, ctype, body = self.get("/api/songs")
        self.assertEqual((status, ctype), (200, "application/json"))
        self.assertEqual([s["id"] for s in json.loads(body)["songs"]], [SONG_ID])

    def test_song_files(self):
        for name, ctype in (("score.alphatex", "text/plain"), ("tempo.json", "application/json"), ("beats.json", "application/json"),
                            ("lyrics.json", "application/json"), ("stems/vocals.wav", "audio/wav")):
            status, got, body = self.get(f"/api/songs/{SONG_ID}/{name}")
            self.assertEqual((status, got), (200, ctype), name)
            self.assertEqual(body, (self.lib / SONG_ID / name).read_bytes(), name)

    def test_refused_paths(self):
        for path in (f"/api/songs/{SONG_ID}/events.json", f"/api/songs/{SONG_ID}/../../etc/passwd", "/api/songs/../server.py",
                     f"/api/songs/{'0' * 64}/tempo.json", "/vendor/../../player/server.py", "/vendor/alphatab/", "/tests/fixture.py"):
            self.assertEqual(self.get(path)[0], 404, path)

    def test_other_host_refused(self):
        self.assertEqual(self.get("/api/songs", host="example.com")[0], 403)
        self.assertEqual(self.get("/api/songs", host="localhost")[0], 200)

    def test_player_and_vendor(self):
        status, ctype, body = self.get("/")
        self.assertEqual((status, ctype), (200, "text/html"))
        self.assertIn(b'src="app.js"', body)
        for path, ctype in (("/app.js", "text/javascript"), ("/worklet.js", "text/javascript"),
                            ("/vendor/alphatab/alphaTab.min.js", "text/javascript"), ("/vendor/fonts/unbounded-latin-900-normal.woff2", "font/woff2")):
            self.assertEqual(self.get(path)[:2], (200, ctype), path)


if __name__ == "__main__":
    unittest.main()
