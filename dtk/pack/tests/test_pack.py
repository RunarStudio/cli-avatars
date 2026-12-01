"""`dtk pack`: the folder layout, the zip, the requirements rewrite; the uv download is stubbed."""
from __future__ import annotations

import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest import mock

from dtk.pack import __main__ as pack


class PackTest(unittest.TestCase):
    def setUp(self):
        self.out = Path(tempfile.mkdtemp(prefix="dtk-pack-"))

    def tearDown(self):
        shutil.rmtree(self.out)

    def test_requirements_need_no_git_and_leave_torch_to_the_launcher(self):
        req = pack.requirements(pack.DTK / "process" / "requirements.txt")
        self.assertNotIn("git+", req)
        self.assertNotIn("torch==", req)
        self.assertNotIn("pyfluidsynth", req)
        self.assertIn("demucs==4.0.1", req)
        self.assertIn("adtof-pytorch @ https://github.com/xavriley/ADTOF-pytorch/archive/85c192e78f716ea0b111cc8a5ee4a8f6a3a4f8a9.zip", req)

    def test_build(self):
        with mock.patch.object(pack, "fetch_uv", return_value=b"uv"):
            for target, launchers, exe in (("linux", ["DTK.sh"], "uv"), ("windows", ["DTK.cmd", "dtk.ps1"], "uv.exe")):
                z = pack.build(target, self.out)
                with zipfile.ZipFile(z) as zf:
                    names = set(zf.namelist())
                    for n in launchers + [f"bin/{exe}", "requirements.txt", "README.md", "library/", "dtk/__main__.py",
                                          "dtk/player/web/index.html", "dtk/design/vendor/alphatab/alphaTab.min.js"]:
                        self.assertIn(f"DTK/{n}", names, (target, n))
                    for n in ("dtk/player/tests/", "dtk/reference/", "dtk/design/c-foco/", "dtk/pack/", "dtk/library/"):
                        self.assertFalse(any(m.startswith(f"DTK/{n}") for m in names), (target, n))
                    if target == "linux":
                        for n in ("DTK/DTK.sh", "DTK/bin/uv"):
                            self.assertTrue(zf.getinfo(n).external_attr >> 16 & 0o111, n)


if __name__ == "__main__":
    unittest.main()
