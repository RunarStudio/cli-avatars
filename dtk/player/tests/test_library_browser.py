"""One headless, muted Chromium run of the library: add an MP3 through the file chooser, watch its stages, open it,
re-add it (cache hit), drop a second file, remove one.

`dtk process` is stubbed (fake_process.py); DTK_TEST_MP3=<mp3> adds that file instead and, with DTK_REAL_PROCESS=1,
runs the real pipeline on it (this interpreter needs the models). Skipped when no Chromium is found."""
from __future__ import annotations

import os
import shutil
import tempfile
import threading
import unittest
from pathlib import Path

from dtk.player.jobs import process_cmd
from dtk.player.server import make_server

from .chrome import Chrome, find_chrome
from .test_library import fake_cmd

REAL = os.environ.get("DTK_REAL_PROCESS") == "1"


@unittest.skipUnless(find_chrome(), "no Chromium found (set DTK_CHROME)")
class LibraryBrowserTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="dtk-libbrowser-"))
        self.lib = self.tmp / "library"
        given = os.environ.get("DTK_TEST_MP3")
        self.mp3 = Path(given) if given else self.tmp / "synthetic.mp3"
        if not given:
            self.mp3.write_bytes(b"ID3 synthetic test song " * 64)
        self.httpd = make_server(self.lib, 0, process_cmd if REAL else fake_cmd)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.c = Chrome(find_chrome(), 1366, 768)
        self.c.goto(f"http://127.0.0.1:{self.httpd.server_address[1]}/")
        self.c.wait("!!document.querySelector('#songs .empty')", 15)

    def tearDown(self):
        self.c.close()
        self.httpd.shutdown()
        self.httpd.jobs.close()
        self.httpd.server_close()
        shutil.rmtree(self.tmp)

    def choose(self, path: Path):
        """Picks a file in the library's file chooser, as a user would."""
        oid = self.c.page("Runtime.evaluate", expression="document.getElementById('file')")["result"]["objectId"]
        self.c.page("DOM.setFileInputFiles", files=[str(path)], objectId=oid)

    def test_add_open_readd_drop_remove(self):
        c = self.c
        self.choose(self.mp3)
        # the job row shows the five stages; one is lit while it runs
        self.assertEqual(c.wait("document.querySelectorAll('#jobs .job .stages li').length", 10), 5)
        c.wait("!!document.querySelector('#jobs .stages li.now') || !!document.querySelector('#songs .song')", 10)
        c.wait("!!document.querySelector('#songs .song') && !document.querySelector('#jobs .job')", 900 if REAL else 30)
        self.assertEqual(c.js("document.querySelector('#songs .song b').textContent"), self.mp3.stem)
        self.assertEqual(c.js("document.getElementById('libcount').textContent"), "1 canción en este ordenador")

        c.click("#songs .song a")
        c.wait("window.dtk && window.dtk.loadMs && !document.getElementById('play').disabled", 30)
        self.assertEqual(c.js("document.getElementById('title').textContent"), self.mp3.stem)
        self.assertGreater(c.js("dtk.st.song.notes.length"), 0)
        self.assertLess(c.js("dtk.loadMs"), 2000)

        # back to the list; the same file again is a cache hit: no new job, one entry
        c.click("#back")
        c.wait("!document.getElementById('library').hidden && !!document.querySelector('#songs .song')", 10)
        runs = (self.lib / ".runs").read_text().split() if not REAL else None
        self.choose(self.mp3)
        c.wait("document.getElementById('status').textContent.includes('ya estaba')", 10)
        self.assertEqual(c.js("document.querySelectorAll('#songs .song').length"), 1)
        self.assertEqual(c.js("document.querySelectorAll('#jobs .job').length"), 0)
        if not REAL:
            self.assertEqual((self.lib / ".runs").read_text().split(), runs)

            # a dropped MP3 is added too
            c.js("""(() => { const dt = new DataTransfer(); dt.items.add(new File(['otra'], 'Otra.mp3', { type: 'audio/mpeg' }));
                for (const t of ['dragenter', 'drop']) dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true })); })()""")
            c.wait("document.querySelectorAll('#songs .song').length === 2", 30)

        # remove asks first, then the song is gone from the list and the disk
        c.click("#songs .song .del")
        c.wait("!!document.querySelector('.delform')", 5)
        c.click(".delform button")
        c.wait(f"document.querySelectorAll('#songs .song').length === {0 if REAL else 1}", 10)
        self.assertEqual(len([d for d in self.lib.iterdir() if len(d.name) == 64]), 0 if REAL else 1)


if __name__ == "__main__":
    unittest.main()
