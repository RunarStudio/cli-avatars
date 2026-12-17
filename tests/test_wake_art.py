"""WAKE-BUTTONS: the Claude · Wake button art (frame counts and sizes, crisp scaling, no Tk)."""

import ast
import unittest
from pathlib import Path

import numpy as np

from cli_avatars.app import wake_art as wa

ROOT = Path(__file__).resolve().parent.parent


class WakeArtTests(unittest.TestCase):
    def test_each_state_has_its_frames_at_cell_size(self):
        self.assertEqual(wa.FRAMES, {"idle": 8, "hover": 1, "pressed": 1, "handover": 12})
        for state, n in wa.FRAMES.items():
            imgs = wa.frames(state)
            self.assertEqual(len(imgs), n)
            for img in imgs:
                self.assertEqual((img.size, img.mode), ((wa.W, wa.H), "RGBA"))
        self.assertTrue(48 <= wa.CELL <= 64)

    def test_the_handover_frames_all_differ(self):
        seq = [np.asarray(f).tobytes() for f in wa.frames("handover")]
        self.assertEqual(len(set(seq)), len(seq))

    def test_pixels_are_opaque_or_clear(self):
        alpha = np.asarray(wa.frame("idle", 3))[..., 3]
        self.assertTrue(set(np.unique(alpha)) <= {0, 255})

    def test_scaling_is_integer_nearest(self):
        img = wa.frame("hover")
        big = np.asarray(wa.scaled(img, 4))
        self.assertEqual(big.shape[:2], (wa.H * 4, wa.W * 4))
        self.assertTrue((big[::4, ::4] == np.asarray(img)).all())

    def test_no_tkinter_import(self):
        tree = ast.parse((ROOT / "cli_avatars" / "app" / "wake_art.py").read_text(encoding="utf-8"))
        names = [a.name for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names]
        names += [n.module or "" for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)]
        self.assertFalse([n for n in names if n.split(".")[0] == "tkinter"])


if __name__ == "__main__":
    unittest.main()
