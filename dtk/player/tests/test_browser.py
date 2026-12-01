"""One headless, muted Chromium run of the player on a synthetic song: score, cursor, mixer, speed, loop, modes, lag.

The song is built by fixture.py; DTK_TEST_SONG=<library>/<sha256> runs it on a processed song instead.
Skipped when no Chromium is found (DTK_CHROME sets the binary)."""
from __future__ import annotations

import os
import shutil
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

from dtk.player.server import make_server

from .chrome import Chrome, find_chrome
from .fixture import make_song

LAG_PROBE = """async (seconds) => {
  const e = dtk.engine, ac = e.ac;
  const src = `registerProcessor('dtk-probe', class extends AudioWorkletProcessor {
    constructor() { super(); this.loud = -1e9; }
    process(inputs) {
      const x = inputs[0][0];
      if (x) for (let j = 0; j < x.length; j++) {
        if (Math.abs(x[j]) < 0.2) continue;
        if (currentFrame + j - this.loud > 0.04 * sampleRate) this.port.postMessage((currentFrame + j) / sampleRate);
        this.loud = currentFrame + j;
      }
      return true;
    } });`;
  if (!window.probeLoaded) { await ac.audioWorklet.addModule(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); window.probeLoaded = true; }
  const probe = new AudioWorkletNode(ac, 'dtk-probe', { numberOfOutputs: 0 }), onsets = [], frames = [];
  e.node.connect(probe);
  probe.port.onmessage = ({ data: t }) => { const ts = ac.getOutputTimestamp(); onsets.push(ts.performanceTime + (t - ts.contextTime) * 1000); };
  let last = null, run = true;
  const rec = () => { const c = dtk.cursor; if (c && c !== last) { frames.push([c.at, c.t]); last = c; } if (run) requestAnimationFrame(rec); };
  requestAnimationFrame(rec);
  await new Promise((r) => setTimeout(r, seconds * 1000));
  run = false; e.node.disconnect(probe);
  const at = (P) => { for (let k = 1; k < frames.length; k++) if (frames[k][0] >= P) { const [a, b] = [frames[k - 1], frames[k]]; return a[1] + (b[1] - a[1]) * (P - a[0]) / ((b[0] - a[0]) || 1); } return null; };
  const cross = (S) => { for (let k = 1; k < frames.length; k++) if (frames[k - 1][1] < S && frames[k][1] >= S) { const [a, b] = [frames[k - 1], frames[k]]; return a[0] + (b[0] - a[0]) * (S - a[1]) / ((b[1] - a[1]) || 1); } return null; };
  const notes = dtk.st.song.notes.map((n) => n.t), lags = [];
  for (const P of onsets) {
    const pos = at(P); if (pos == null) continue;
    const S = notes.reduce((best, t) => (Math.abs(t - pos) < Math.abs(best - pos) ? t : best), Infinity);
    if (Math.abs(S - pos) > 0.12) continue;
    const C = cross(S); if (C != null) lags.push(C - P);
  }
  const abs = lags.map(Math.abs).sort((a, b) => a - b), q = (p) => abs[Math.min(abs.length - 1, Math.floor(p * abs.length))];
  return { n: lags.length, onsets: onsets.length, median: q(0.5), p95: q(0.95), mean: lags.reduce((s, v) => s + v, 0) / (lags.length || 1) };
}"""

RMS = """(() => { const a = dtk.engine.ac.createAnalyser(); a.fftSize = 2048; dtk.engine.node.connect(a);
  window.rmsMax = async (ms) => { let m = 0; const b = new Float32Array(a.fftSize), end = performance.now() + ms;
    while (performance.now() < end) { a.getFloatTimeDomainData(b); m = Math.max(m, Math.sqrt(b.reduce((s, v) => s + v * v, 0) / b.length)); await new Promise((r) => setTimeout(r, 20)); }
    return m; }; })()"""


@unittest.skipUnless(find_chrome(), "no Chromium found (set DTK_CHROME)")
class BrowserTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix="dtk-browser-")
        given = os.environ.get("DTK_TEST_SONG")
        song = Path(given) if given else make_song(Path(cls.tmp))
        cls.synthetic = not given
        cls.httpd = make_server(song.parent, 0)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.httpd.server_address[1]}/?song={song.name}"

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        shutil.rmtree(cls.tmp)

    def setUp(self):
        self.c = Chrome(find_chrome(), 1366, 768)
        self.c.goto(self.url)
        self.c.wait("window.dtk && window.dtk.loadMs", 30)

    def tearDown(self):
        self.c.close()

    def js(self, expr):
        return self.c.js(expr)

    def pos_after(self, seconds):
        time.sleep(seconds)
        return self.js("dtk.engine.position()")

    def test_player(self):
        c = self.c
        # score: every note of the score drawn on the 16th grid, one box per bar
        self.assertGreater(self.js("dtk.st.song.notes.length"), 0)
        self.assertEqual(self.js("document.querySelectorAll('#grid rect.hit').length"), self.js("dtk.st.song.notes.length"))
        self.assertEqual(self.js("dtk.st.boxes.length"), self.js("dtk.st.song.bars.length"))
        self.assertLess(self.js("dtk.loadMs"), 5000)

        # cursor follows the audio clock
        c.click("#play")
        x1 = c.wait("dtk.cursor && dtk.engine.playing && dtk.engine.position() > 0.6 && dtk.cursor.x", 10)
        self.assertEqual(self.js("getComputedStyle(document.getElementById('playhead')).display"), "block")
        t1 = self.js("dtk.cursor.t")
        time.sleep(0.6)
        self.assertGreater(self.js("dtk.cursor.t") - t1, 0.4)
        self.assertNotEqual(self.js("dtk.cursor.x"), x1)

        # mixer: muting every stem silences the output, one stem back sounds, its fader to 0 silences it
        self.js(RMS)
        self.assertGreater(self.js("rmsMax(400)"), 0.01)
        for i in range(4):
            c.click(f'[data-mute="{i}"]')
        self.assertEqual(self.js("dtk.engine.muted.join()"), "true,true,true,true")
        self.assertEqual(self.js("document.body.dataset.drums"), "off")
        time.sleep(0.15)
        self.assertLess(self.js("rmsMax(300)"), 0.002)
        c.click('[data-mute="1"]')
        time.sleep(0.15)
        self.assertGreater(self.js("rmsMax(300)"), 0.01)
        self.js("{ const r = document.querySelector('[data-vol=\"1\"]'); r.value = 0; r.dispatchEvent(new Event('input', { bubbles: true })); }")
        time.sleep(0.15)
        self.assertLess(self.js("rmsMax(300)"), 0.002)
        self.js("{ const r = document.querySelector('[data-vol=\"1\"]'); r.value = 100; r.dispatchEvent(new Event('input', { bubbles: true })); }")
        for i in (0, 2, 3):
            c.click(f'[data-mute="{i}"]')
        self.assertEqual(self.js("dtk.engine.muted.join()"), "false,false,false,false")

        # speed: 50 % runs the song clock at half speed
        for _ in range(10):
            c.click("#slower")
        self.assertEqual(self.js("dtk.engine.speed"), 0.5)
        p0 = self.js("dtk.engine.position()")
        rate = (self.pos_after(1.0) - p0) / 1.0
        self.assertAlmostEqual(rate, 0.5, delta=0.12)
        for _ in range(10):
            c.click("#faster")
        self.assertEqual(self.js("dtk.engine.speed"), 1)

        # loop A-B on the current bar: the clock wraps and stays inside
        c.click("#loop-a")
        c.click("#loop-b")
        a, b = self.js("[dtk.st.loop.a, dtk.st.loop.b]")
        seen, end = [], time.monotonic() + (b - a) * 1.6
        while time.monotonic() < end:
            seen.append(self.js("dtk.engine.position()"))
            time.sleep(0.05)
        self.assertTrue(all(a - 0.05 <= p <= b + 0.05 for p in seen), (a, b, seen))
        self.assertTrue(any(q < p for p, q in zip(seen, seen[1:])), "never wrapped")
        c.click("#loop-clear")

        # lyrics: the sung line is split into words
        lines = self.js("dtk.st.lyrics.length")
        if lines:
            self.js("dtk.engine.seek(dtk.st.lyrics[0].t + 0.05)")
            n = c.wait("document.querySelectorAll('#lyrics .l.cur span').length", 3)
            self.assertEqual(n, self.js("dtk.st.lyrics[0].words.length"))

        # count-in: one bar of clicks before the song moves
        c.click("#play")
        c.click("#countin")
        c.click("#play")
        self.assertGreater(c.wait("dtk.engine.count", 2), 0)
        c.wait("!dtk.engine.count && dtk.engine.position() > 0", 10)
        c.click("#countin")

        # Music Mode: alphaTab notation with a box per bar, cursor still moving
        c.click("#m-music")
        c.wait("document.querySelector('#notation svg') && dtk.st.boxes.length", 20)
        self.assertEqual(self.js("dtk.st.boxes.filter(Boolean).length"), self.js("dtk.st.song.bars.length"))
        t1 = self.js("dtk.cursor.t")
        time.sleep(0.4)
        self.assertGreater(self.js("dtk.cursor.t"), t1)
        c.click("#m-learn")
        c.wait("document.body.dataset.mode === 'learn'", 3)

    def test_cursor_lag(self):
        """Cursor crossing a note vs. that note's click in the audio output, at 100, 75 and 50 % speed."""
        if not self.synthetic:
            self.skipTest("needs the click fixture")
        c = self.c
        for i in (1, 2, 3):
            c.click(f'[data-mute="{i}"]')
        for speed in (1, 0.75, 0.5):
            self.js(f"dtk.engine.setSpeed({speed}); dtk.engine.seek(0)")
            if not self.js("dtk.engine.playing"):
                c.click("#play")
            r = self.js(f"({LAG_PROBE})(5)")
            self.assertGreaterEqual(r["n"], 6, r)
            print(f"\ncursor lag at {speed:.0%}: median {r['median']:.1f} ms, p95 {r['p95']:.1f} ms, mean {r['mean']:+.1f} ms "
                  f"({r['n']} of {r['onsets']} onsets)", file=sys.stderr)
            self.assertLessEqual(r["median"], 30)

    def test_seek_drops_old_clock(self):
        """Clock messages the worklet sent before a seek never move the cursor back to the old position."""
        c = self.c
        c.click("#play")
        self.js("dtk.engine.seek(4)")
        c.wait("dtk.engine.position() > 4.3", 10)
        seen = self.js("""(async () => {
          const seen = []; let run = true;
          const rec = () => { seen.push(dtk.engine.position()); if (run) requestAnimationFrame(rec); };
          const end = performance.now() + 60; while (performance.now() < end);  // clocks from before the seek queue up
          dtk.engine.seek(0.2); rec();
          await new Promise((r) => setTimeout(r, 400)); run = false;
          return seen; })()""")
        self.assertLess(max(seen), 1, seen)


if __name__ == "__main__":
    unittest.main()
