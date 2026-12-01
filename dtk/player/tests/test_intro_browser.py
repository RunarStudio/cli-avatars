"""Headless, muted Chromium: the intro is one compact row in both modes, and the song list renames a song."""
from __future__ import annotations

import contextlib
import io
import json
import shutil
import tempfile
import threading
import time
import unittest
from pathlib import Path

from dtk.core.__main__ import main as core
from dtk.player.server import make_server

from .chrome import Chrome, find_chrome
from .fixture import BEAT, OFFSET, make_song

INTRO = 2


@unittest.skipUnless(find_chrome(), "no Chromium found (set DTK_CHROME)")
class IntroBrowserTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="dtk-intro-")
        cls.song = make_song(Path(cls.tmp))
        events = cls.song / "events.json"
        hits = json.loads(events.read_text())["hits"]
        events.write_text(json.dumps({"hits": [h for h in hits if h["time"] >= OFFSET + 4 * INTRO * BEAT - 0.01]}))
        with contextlib.redirect_stdout(io.StringIO()):
            core(["score", str(events), str(cls.song / "beats.json"), "-o", str(cls.song)])
        cls.httpd = make_server(cls.song.parent, 0)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()
        cls.base = f"http://127.0.0.1:{cls.httpd.server_address[1]}/"

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        shutil.rmtree(cls.tmp)

    def setUp(self):
        self.c = Chrome(find_chrome(), 1366, 768)

    def tearDown(self):
        self.c.close()

    def boxes(self):
        return self.c.js("dtk.st.boxes.map((b) => b && [Math.round(b.left), Math.round(b.top), Math.round(b.w), Math.round(b.h)])")

    def test_intro_is_one_row(self):
        c = self.c
        c.goto(f"{self.base}?song={self.song.name}")
        c.wait("window.dtk && window.dtk.loadMs", 30)
        self.assertIn(f"Intro · {INTRO} compases", c.js("document.querySelector('#grid .introsec').textContent"))
        self.assertEqual(c.js("document.querySelectorAll('#grid .sec').length"), 2)
        boxes = self.boxes()
        self.assertEqual(len(boxes), c.js("dtk.st.song.bars.length"))
        (l0, t0, w0, h0), (l1, t1, _, h1), (_, t2, _, h2) = boxes[:3]
        self.assertEqual((t0, h0), (t1, h1))
        self.assertGreater(l1, l0 + w0 - 2)
        self.assertLess(h0, h2 / 3)
        self.assertGreater(t2, t0)
        c.js("dtk.engine.seek(%f)" % (OFFSET + 1.5 * 4 * BEAT))
        c.wait("dtk.cursor && dtk.cursor.bar === 1", 5)
        self.assertEqual(c.js("document.getElementById('section').textContent"), "Intro")
        c.click("#m-music")
        c.wait("document.querySelector('#notation svg') && dtk.st.boxes.length", 20)
        time.sleep(0.3)
        self.assertEqual(c.js("Math.round(parseFloat(document.getElementById('cursor').style.left) + 4)"), round(c.js("dtk.st.boxes[1].left")))
        self.assertEqual(c.js("document.getElementById('section').textContent"), "Intro")
        c.click("#m-learn")
        c.wait("!!document.querySelector('#grid .introsec')", 5)

        c.click("#m-music")
        c.wait("document.querySelector('#notation svg') && dtk.st.boxes.length", 20)
        boxes = self.boxes()
        self.assertTrue(all(boxes))
        self.assertEqual(len(boxes), c.js("dtk.st.song.bars.length"))
        self.assertEqual(boxes[0][1], boxes[1][1])
        self.assertGreater(boxes[1][0], boxes[0][0])
        drawn = c.js("document.getElementById('notation').api.renderer.boundsLookup.staffSystems.reduce((n, s) => n + s.bars.length, 0)")
        self.assertEqual(drawn, len(boxes) - (INTRO - 1))
        self.assertEqual(c.js("document.querySelector('#score .introtag:not([hidden])').textContent"), f"Intro · {INTRO} compases")
        self.assertGreaterEqual(c.js("parseFloat(document.querySelector('#score .introtag').style.top)"), boxes[0][1])

    def test_rename_from_the_list(self):
        c = self.c
        c.goto(self.base)
        c.wait("!!document.querySelector('#songs .ren')", 15)
        c.click("#songs .ren")
        c.js("document.querySelector('.renform input').value = 'Tema de prueba'")
        c.click(".renform button")
        self.assertEqual(c.wait("(document.querySelector('#songs a b') || {}).textContent === 'Tema de prueba' && 'ok'", 5), "ok")
        self.assertEqual(json.loads((self.song / "meta.json").read_text())["title"], "Tema de prueba")


if __name__ == "__main__":
    unittest.main()
