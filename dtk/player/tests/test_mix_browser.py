"""The 4-stem mix stays below 0 dBFS with every fader at 100 % and keeps the stems' relative balance.

Skipped when no Chromium is found (DTK_CHROME sets the binary)."""
from __future__ import annotations

import shutil
import tempfile
import threading
import time
import unittest
from pathlib import Path

from dtk.player.server import make_server

from .chrome import Chrome, find_chrome
from .fixture import _tone, _wav, make_song

AMPS = {"drums": 0.6, "bass": 0.5, "vocals": 0.4, "other": 0.3}  # in phase: the sum peaks at 1.8
PEAK = """(() => { const a = dtk.engine.ac.createAnalyser(); a.fftSize = 2048; dtk.engine.node.connect(a);
  window.peakMax = async (ms) => { let m = 0; const b = new Float32Array(a.fftSize), end = performance.now() + ms;
    while (performance.now() < end) { a.getFloatTimeDomainData(b); for (const v of b) m = Math.max(m, Math.abs(v)); await new Promise((r) => setTimeout(r, 15)); }
    return m; }; })()"""


@unittest.skipUnless(find_chrome(), "no Chromium found (set DTK_CHROME)")
class MixTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="dtk-mix-")
        song = make_song(Path(self.tmp))
        for stem, amp in AMPS.items():
            _wav(song / "stems" / f"{stem}.wav", _tone(220, amp))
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

    def solo(self, keep):
        self.c.js(f"[0, 1, 2, 3].forEach((i) => dtk.engine.setMute(i, !{list(keep)}.includes(i)))")
        time.sleep(0.2)
        return self.c.js("peakMax(400)")

    def test_full_mix_below_0_dbfs_and_balance_kept(self):
        self.c.click("#play")
        self.c.wait("dtk.engine.playing && dtk.engine.position() > 0.3", 10)
        self.c.js(PEAK)
        full = self.solo(range(4))
        self.assertGreater(full, 0.5)
        self.assertLess(full, 1.0)
        peaks = [self.solo([i]) for i in range(4)]
        for p, amp in zip(peaks, AMPS.values()):
            self.assertAlmostEqual(p / peaks[0], amp / AMPS["drums"], delta=0.03)
