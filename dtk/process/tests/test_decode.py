"""The PyAV decoder (used where ffmpeg is not installed, e.g. the Windows pack) matches demucs' ffmpeg one."""
from __future__ import annotations

import importlib.util
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from dtk.process import stages

HAVE = all(importlib.util.find_spec(m) for m in ("av", "torch", "demucs")) and shutil.which("ffmpeg")


@unittest.skipUnless(HAVE, "needs av, torch, demucs and ffmpeg (the pipeline venv)")
class DecodeTest(unittest.TestCase):
    def test_pyav_matches_ffmpeg(self):
        with tempfile.TemporaryDirectory() as tmp:
            mp3 = Path(tmp) / "tone.mp3"
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=f=440:r=48000:d=3", "-ac", "2", str(mp3)], check=True)
            for sr, ch in ((44100, 2), (22050, 1)):
                ref = stages._read(mp3, sr, ch)
                with mock.patch.object(stages.shutil, "which", return_value=None):
                    got = stages._read(mp3, sr, ch)
                self.assertEqual(got.shape[0], ch)
                self.assertLessEqual(abs(got.shape[1] - ref.shape[1]), sr // 100, (sr, ch))
                n = min(got.shape[1], ref.shape[1])
                self.assertLess(float((got[:, :n] - ref[:, :n]).abs().max()), 0.02, (sr, ch))


if __name__ == "__main__":
    unittest.main()
