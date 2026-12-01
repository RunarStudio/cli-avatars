"""A song processed by an older pipeline is not served as current: the server redoes its stale stages on start."""
from __future__ import annotations

import json
import shutil
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from dtk.player.jobs import process_cmd
from dtk.player.server import make_server
from dtk.process.pipeline import STAGES

from .fixture import SONG_ID, make_song


class StaleSongTest(unittest.TestCase):
    def setUp(self):
        self.lib = Path(tempfile.mkdtemp(prefix="dtk-stale-"))
        song = make_song(self.lib)
        tempo = json.loads((song / "tempo.json").read_text())
        self.bpm = round(tempo["bars"][0]["bpm"])
        tempo["bars"][0]["bpm"] = self.bpm * 2  # what the score stage wrote before the tempo octave fix
        (song / "tempo.json").write_text(json.dumps(tempo))
        (song / "meta.json").write_text(json.dumps({"source": "synthetic.mp3", "stages": {s.name: {} for s in STAGES}}))

    def start(self, cmd=process_cmd):
        self.httpd = make_server(self.lib, 0, cmd)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.httpd.server_address[1]}"

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.jobs.close()
        self.httpd.server_close()
        shutil.rmtree(self.lib)

    def get(self, path):
        with urllib.request.urlopen(self.url + path, timeout=10) as r:
            return r.status, r.read()

    def listing(self):
        return json.loads(self.get("/api/songs")[1])

    def test_stale_song_is_redone_then_listed_at_its_current_reading(self):
        self.start()
        first = self.listing()
        self.assertEqual(first["songs"], [])
        self.assertEqual([j["id"] for j in first["jobs"]], [SONG_ID])
        end = time.monotonic() + 60
        while time.monotonic() < end and any(j["state"] in ("queued", "running") for j in self.listing()["jobs"]):
            time.sleep(0.1)
        done = self.listing()
        self.assertEqual(done["jobs"], [])
        self.assertEqual([(s["id"], s["bpm"]) for s in done["songs"]], [(SONG_ID, self.bpm)])
        self.assertTrue((self.lib / SONG_ID / "stems" / "drums.wav").is_file())

    def test_stale_song_files_are_not_served(self):
        self.start(lambda song, library: [sys.executable, "-c", "import time; time.sleep(30)"])
        with self.assertRaises(urllib.error.HTTPError) as e:
            self.get(f"/api/songs/{SONG_ID}/tempo.json")
        self.assertEqual(e.exception.code, 404)


if __name__ == "__main__":
    unittest.main()
