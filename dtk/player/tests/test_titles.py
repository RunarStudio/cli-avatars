"""Song names in the list: ID3 or user title, else a plain name; renaming writes meta.json, from this page only."""
from __future__ import annotations

import http.client
import json
import shutil
import tempfile
import threading
import unittest
from pathlib import Path

from dtk.player.server import REQUIRED, Library, make_server

SOURCES = {"1" * 64: "20261201T152921Z-liaison-1d648d-1.mp3", "0" * 64: "20261201T152921Z-liaison-1d648d-0.mp3",
           "2" * 64: "20261201T160000Z-Mi grabación.mp3", "3" * 64: "batería.mp3"}


def song(lib: Path, sid: str, **meta) -> None:
    d = lib / sid
    for f in REQUIRED:
        (d / f).parent.mkdir(parents=True, exist_ok=True)
        (d / f).write_text("{}")
    (d / "meta.json").write_text(json.dumps({"stages": {}, **meta}))


class TitleTest(unittest.TestCase):
    def setUp(self):
        self.lib = Path(tempfile.mkdtemp(prefix="dtk-titles-"))
        for sid, src in SOURCES.items():
            song(self.lib, sid, source=src)
        song(self.lib, "4" * 64, source="20261201T152921Z-liaison-1d648d-3.mp3", title="Del ID3", artist="Alguien")
        self.httpd = make_server(self.lib, 0)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.port = self.httpd.server_address[1]

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        shutil.rmtree(self.lib)

    def titles(self):
        return {s["id"][0]: (s["title"], s.get("artist")) for s in Library(self.lib).songs()}

    def post(self, path, body, host="127.0.0.1", ctype="application/json", origin=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        c.putrequest("POST", path, skip_host=True)
        c.putheader("Host", f"{host}:{self.port}")
        c.putheader("Content-Type", ctype)
        if origin:
            c.putheader("Origin", origin)
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        c.putheader("Content-Length", str(len(data)))
        c.endheaders(data)
        r = c.getresponse()
        r.read()
        c.close()
        return r.status

    def test_plain_names(self):
        t = self.titles()
        self.assertEqual((t["0"][0], t["1"][0]), ("Canción 1", "Canción 2"))
        self.assertEqual(t["2"][0], "Mi grabación")
        self.assertEqual(t["3"][0], "batería")
        self.assertEqual(t["4"], ("Del ID3", "Alguien"))

    def test_rename(self):
        sid = "1" * 64
        self.assertEqual(self.post(f"/api/songs/{sid}/title", {"title": "  Nombre nuevo "},
                                   origin=f"http://127.0.0.1:{self.port}"), 204)
        self.assertEqual(self.titles()["1"][0], "Nombre nuevo")
        self.assertEqual(self.titles()["0"][0], "Canción 1")
        self.assertEqual(self.post("/api/songs/" + "0" * 64 + "/title", {"title": "Otro"}), 204)
        self.assertEqual(self.titles()["1"][0], "Nombre nuevo")
        meta = json.loads((self.lib / sid / "meta.json").read_text())
        self.assertEqual((meta["title"], meta["source"]), ("Nombre nuevo", SOURCES[sid]))
        self.assertEqual(self.post(f"/api/songs/{sid}/title", {"title": "x" * 500}), 204)
        self.assertEqual(len(self.titles()["1"][0]), 120)
        self.assertEqual(self.post(f"/api/songs/{sid}/title", {"title": " "}), 204)
        self.assertEqual(self.titles()["1"][0], "Canción 2")
        song(self.lib, "5" * 64, source="20261201T152921Z-liaison-1d648d-5.mp3")
        self.assertEqual(self.titles()["5"][0], "Canción 4")  # numbers count every upload, renamed or tagged too

    def test_rename_refused(self):
        sid = "1" * 64
        before = (self.lib / sid / "meta.json").read_text()
        for args, want in ((("/api/songs/" + "f" * 64 + "/title", {"title": "a"}), 404),
                           ((f"/api/songs/{sid}/meta.json", {"title": "a"}), 404),
                           ((f"/api/songs/{sid}/title", {"title": 3}), 400),
                           ((f"/api/songs/{sid}/title", b"{"), 400)):
            self.assertEqual(self.post(*args), want, args)
        self.assertEqual(self.post(f"/api/songs/{sid}/title", {"title": "a"}, host="example.com"), 403)
        self.assertEqual(self.post(f"/api/songs/{sid}/title", {"title": "a"}, origin="http://evil.example"), 403)
        self.assertEqual(self.post(f"/api/songs/{sid}/title", b"title=a", ctype="application/x-www-form-urlencoded"), 415)
        self.assertEqual((self.lib / sid / "meta.json").read_text(), before)


if __name__ == "__main__":
    unittest.main()
