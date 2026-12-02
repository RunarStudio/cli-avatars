"""In a long rest between two lyric lines the player shows a rest mark, not the last line as if still sung.

Skipped when no Chromium is found (DTK_CHROME sets the binary)."""
from __future__ import annotations

import shutil
import tempfile
import threading
import unittest
from pathlib import Path

from dtk.player.server import make_server

from .chrome import Chrome, find_chrome
from .fixture import make_song


@unittest.skipUnless(find_chrome(), "no Chromium found (set DTK_CHROME)")
class LyricsRestTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="dtk-rest-")
        song = make_song(Path(self.tmp))  # lines 0.5-2.1 s and 2.5-4.1 s, audio until 13.5 s
        self.httpd = make_server(song.parent, 0)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.c = Chrome(find_chrome(), 1366, 768)
        self.c.goto(f"http://127.0.0.1:{self.httpd.server_address[1]}/?song={song.name}")
        self.c.wait("window.dtk && window.dtk.loadMs", 30)

    def tearDown(self):
        self.c.close()
        self.httpd.shutdown()
        self.httpd.server_close()
        shutil.rmtree(self.tmp)

    def shown(self, t):
        self.c.js(f"dtk.engine.seek({t})")
        self.c.wait(f"Math.abs(dtk.engine.position() - {t}) < 0.01", 3)
        self.c.js("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))")
        return self.c.wait("""(() => { const q = (s) => [...document.querySelectorAll('#lyrics .l.' + s)].map((p) => p.textContent);
          const cur = q('cur'); return cur.length && { prev: q('prev'), cur: cur[0], next: q('next') }; })()""", 3)

    def test_rest_after_the_last_line(self):
        self.assertEqual(self.shown(3.0)["cur"], "five six seven eight")
        rest = self.shown(9.0)
        self.assertEqual((rest["prev"], rest["cur"], rest["next"]), (["five six seven eight"], "♪", []))
