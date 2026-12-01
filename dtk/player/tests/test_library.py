"""Library routes: add an MP3 (job queue, stage progress, hash cache), remove a song, refusals; `dtk process` stubbed."""
from __future__ import annotations

import http.client
import json
import os
import shutil
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from urllib.parse import quote

from dtk.player.jobs import STAGES
from dtk.player.server import make_server


def fake_cmd(mp3, library):
    return [sys.executable, "-m", "dtk.player.tests.fake_process", str(mp3), "--library", str(library)]


class LibraryRoutesTest(unittest.TestCase):
    def setUp(self):
        self.lib = Path(tempfile.mkdtemp(prefix="dtk-library-"))
        self.httpd = make_server(self.lib, 0, fake_cmd)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.port = self.httpd.server_address[1]

    def tearDown(self):
        os.environ.pop("DTK_FAKE_DELAY", None)
        self.httpd.shutdown()
        self.httpd.jobs.close()
        self.httpd.server_close()
        shutil.rmtree(self.lib)

    def request(self, method, path, body=None, headers=None, host="127.0.0.1"):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        c.putrequest(method, path, skip_host=True)
        c.putheader("Host", f"{host}:{self.port}")
        for k, v in (headers or {}).items():
            c.putheader(k, v)
        c.putheader("Content-Length", str(len(body or b"")))
        c.endheaders()
        if body:
            c.send(body)
        r = c.getresponse()
        data = r.read()
        c.close()
        return r.status, (json.loads(data) if r.getheader("Content-Type") == "application/json" and data else data)

    def add(self, name, data, **headers):
        return self.request("POST", "/api/songs", data, {"X-File-Name": quote(name), "Content-Type": "audio/mpeg",
                                                          "Origin": f"http://127.0.0.1:{self.port}", **headers})

    def listing(self):
        return self.request("GET", "/api/songs")[1]

    def wait_idle(self, timeout=30):
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            jobs = self.listing()["jobs"]
            if not any(j["state"] in ("queued", "running") for j in jobs):
                return jobs
            time.sleep(0.05)
        raise TimeoutError

    def runs(self):
        p = self.lib / ".runs"
        return p.read_text().split() if p.exists() else []

    def test_add_processes_and_lists(self):
        status, body = self.add("Mi canción.mp3", b"mp3 one")
        self.assertEqual(status, 202)
        self.assertEqual((body["job"]["id"], body["job"]["name"]), (body["id"], "Mi canción.mp3"))
        self.assertEqual(self.wait_idle(), [])
        songs = self.listing()["songs"]
        self.assertEqual([(s["id"], s["title"], s["bpm"]) for s in songs], [(body["id"], "Mi canción", 120)])
        self.assertEqual(list((self.lib / ".incoming").iterdir()), [])

    def test_same_mp3_twice_is_one_entry_and_one_run(self):
        first = self.add("a.mp3", b"same bytes")[1]
        self.wait_idle()
        status, again = self.add("a copy.mp3", b"same bytes")
        self.assertEqual((status, again), (200, {"id": first["id"], "cached": True}))
        self.assertEqual(len(self.listing()["songs"]), 1)
        self.assertEqual(self.runs(), ["a.mp3"])

    def test_same_mp3_while_queued_joins_the_job(self):
        os.environ["DTK_FAKE_DELAY"] = "0.3"
        one, two = self.add("a.mp3", b"same bytes")[1], self.add("a.mp3", b"same bytes")[1]
        self.assertEqual(one["id"], two["id"])
        self.wait_idle()
        self.assertEqual(self.runs(), ["a.mp3"])

    def test_progress_reports_stages_in_order_one_job_at_a_time(self):
        os.environ["DTK_FAKE_DELAY"] = "0.25"
        a, b = self.add("a.mp3", b"song a")[1]["id"], self.add("b.mp3", b"song b")[1]["id"]
        seen, end = [], time.monotonic() + 30
        while time.monotonic() < end:
            jobs = self.listing()["jobs"]
            if not jobs:
                break
            self.assertLessEqual(sum(j["state"] == "running" for j in jobs), 1, jobs)
            for j in jobs:
                if j["state"] == "running" and (j["id"], j["stage"]) not in seen:
                    seen.append((j["id"], j["stage"]))
                    self.assertEqual(j["done"], list(STAGES[:STAGES.index(j["stage"])]) if j["stage"] else list(STAGES))
            time.sleep(0.03)
        self.assertEqual([s for i, s in seen if i == a][:2], ["separate", "transcribe"])
        self.assertLess(seen.index((a, "separate")), seen.index((b, "separate")))
        self.assertEqual({s["id"] for s in self.listing()["songs"]}, {a, b})

    def test_failed_job_shows_error_and_remove_clears_it(self):
        sid = self.add("fail.mp3", b"broken")[1]["id"]
        [job] = self.wait_idle()
        self.assertEqual((job["id"], job["state"], job["error"]), (sid, "error", "RuntimeError: separate blew up"))
        self.assertEqual(self.request("DELETE", f"/api/songs/{sid}")[0], 204)
        self.assertEqual(self.listing(), {"songs": [], "jobs": []})

    def test_remove(self):
        sid = self.add("a.mp3", b"song a")[1]["id"]
        self.wait_idle()
        self.assertEqual(self.request("DELETE", f"/api/songs/{sid}", headers={"Origin": "http://evil.example"})[0], 403)
        self.assertEqual(self.request("DELETE", f"/api/songs/{sid}")[0], 204)
        self.assertFalse((self.lib / sid).exists())
        self.assertEqual(self.listing()["songs"], [])
        self.assertEqual(self.request("DELETE", f"/api/songs/{sid}")[0], 404)
        for path in ("/api/songs/../x", "/api/songs/" + "F" * 64, "/api/songs"):
            self.assertEqual(self.request("DELETE", path)[0], 404, path)

    def test_remove_while_processing_is_refused(self):
        os.environ["DTK_FAKE_DELAY"] = "0.3"
        sid = self.add("a.mp3", b"song a")[1]["id"]
        self.assertEqual(self.request("DELETE", f"/api/songs/{sid}")[0], 409)
        self.wait_idle()
        self.assertEqual(len(self.listing()["songs"]), 1)

    def test_add_refusals(self):
        self.assertEqual(self.add("notes.txt", b"x")[0], 415)
        self.assertEqual(self.add("a.mp3", b"")[0], 411)
        self.assertEqual(self.add("a.mp3", b"x", Origin="http://evil.example")[0], 403)
        self.assertEqual(self.request("POST", "/api/songs", b"x", {"X-File-Name": "a.mp3"}, host="example.com")[0], 403)
        self.assertEqual(self.runs(), [])


if __name__ == "__main__":
    unittest.main()
