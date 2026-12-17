"""WAKE-BUTTONS: the Claude, Cursor and Grok · Wake button art (frame counts and sizes, crisp scaling, no Tk)."""

import ast
import unittest
from pathlib import Path

import numpy as np

from cli_avatars.app import wake_art as wa
from cli_avatars.app import wake_cursor as wc
from cli_avatars.app import wake_grok as wg

ROOT = Path(__file__).resolve().parent.parent
BUTTONS = {wa: "handover", wc: "handover", wg: "dispatch"}


class WakeArtTests(unittest.TestCase):
    def test_each_state_has_its_frames_at_cell_size(self):
        for mod, seq in BUTTONS.items():
            self.assertEqual(mod.FRAMES, {"idle": 8, "hover": 1, "pressed": 1, seq: 12})
            for state, n in mod.FRAMES.items():
                imgs = mod.frames(state)
                self.assertEqual(len(imgs), n)
                for img in imgs:
                    self.assertEqual((img.size, img.mode), ((wa.W, wa.H), "RGBA"))
        self.assertTrue(48 <= wa.CELL <= 64)

    def test_the_sequence_frames_all_differ(self):
        for mod, seq in BUTTONS.items():
            frames = [np.asarray(f).tobytes() for f in mod.frames(seq)]
            self.assertEqual(len(set(frames)), len(frames), mod.__name__)

    def test_pixels_are_opaque_or_clear(self):
        for mod in BUTTONS:
            alpha = np.asarray(mod.frame("idle", 3))[..., 3]
            self.assertTrue(set(np.unique(alpha)) <= {0, 255})

    def test_the_three_share_one_silhouette(self):
        alpha = {np.asarray(mod.frame(state))[..., 3].tobytes() for mod in BUTTONS for state in ("idle", "pressed")}
        self.assertEqual(len(alpha), 1)

    def test_scaling_is_integer_nearest(self):
        img = wa.frame("hover")
        big = np.asarray(wa.scaled(img, 4))
        self.assertEqual(big.shape[:2], (wa.H * 4, wa.W * 4))
        self.assertTrue((big[::4, ::4] == np.asarray(img)).all())

    def test_no_tkinter_import(self):
        for name in ("wake_art", "wake_cursor", "wake_grok"):
            tree = ast.parse((ROOT / "cli_avatars" / "app" / f"{name}.py").read_text(encoding="utf-8"))
            names = [a.name for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names]
            names += [n.module or "" for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)]
            self.assertFalse([n for n in names if n.split(".")[0] == "tkinter"], name)


if __name__ == "__main__":
    unittest.main()
