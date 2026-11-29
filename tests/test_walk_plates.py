"""WALKPLATES: walking avatars' nameplates never touch or overlap any plate or the HUD; no plate jitters."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.app import nameplates  # noqa: E402


class _Scene:
    def winfo_width(self):
        return 800

    def winfo_height(self):
        return 600


def _avatar(name):
    return SimpleNamespace(aw=48, ah=48, plate_text=lambda: f"{name}\nidle")


def _size(_scene, text):
    return 8 * len(text.split("\n")[0]) + 6, 22


def _clear(a, b) -> bool:
    """At least 1 px between the two (left, top, right, bottom) boxes."""
    return a[2] < b[0] or b[2] < a[0] or a[3] < b[1] or b[3] < a[1]


def _run(test, paths, steps, hud=()):
    """Seat every frame; assert no two plates (or a plate and the HUD) touch. Offsets per avatar per frame."""
    avs = {aid: _avatar(aid) for aid in paths}
    offsets = {aid: [] for aid in avs}
    with patch.object(nameplates, "plate_pixels", _size):
        for step in range(steps):
            spots = {aid: path(step) for aid, path in paths.items()}
            nameplates.seat_inside(_Scene(), sorted(avs), spots, avs, None, list(hud))
            boxes = {}
            for aid, av in avs.items():
                left, top, width, height = av._label_box
                boxes[aid] = (left, top, left + width, top + height)
                offsets[aid].append((left - int(spots[aid][0] - 24), top - int(spots[aid][1] - 24)))
            names = sorted(boxes)
            for i, a in enumerate(names):
                for b in names[i + 1:]:
                    test.assertTrue(_clear(boxes[a], boxes[b]), f"step {step}: {a} {boxes[a]} touches {b} {boxes[b]}")
                for bar in hud:
                    test.assertTrue(_clear(boxes[a], bar), f"step {step}: {a} {boxes[a]} touches the HUD {bar}")
    return offsets


def _moves(seen) -> int:
    return sum(1 for a, b in zip(seen, seen[1:]) if a != b)


class WalkPlates(unittest.TestCase):
    def test_two_walkers_crossing_never_touch(self):
        paths = {"wren": lambda s: (300.0 + s * 3.4, 300.0), "quill": lambda s: (500.0 - s * 3.4, 302.0)}
        offsets = _run(self, paths, 60)
        for aid, seen in offsets.items():
            self.assertLessEqual(_moves(seen), 2, f"{aid} plate jitters: {seen}")

    def test_walker_passing_a_stander_never_touches_and_the_stander_keeps_its_plate(self):
        paths = {"mira": lambda s: (400.0, 300.0), "orch": lambda s: (520.0 - s * 3.7, 296.0 + s * 0.13)}
        offsets = _run(self, paths, 60)
        self.assertEqual(len(set(offsets["mira"])), 1, f"the stander's plate moved: {sorted(set(offsets['mira']))}")
        self.assertLessEqual(_moves(offsets["orch"]), 2, f"walker plate jitters: {offsets['orch']}")

    def test_slow_sub_pixel_walker_does_not_jitter(self):
        paths = {"mira": lambda s: (400.0, 300.0), "tess": lambda s: (330.0 + s * 0.4, 304.0)}
        offsets = _run(self, paths, 350)
        self.assertEqual(len(set(offsets["mira"])), 1, f"the stander's plate moved: {sorted(set(offsets['mira']))}")
        self.assertLessEqual(_moves(offsets["tess"]), 2, "walker plate jitters")

    def test_walkers_stay_off_the_hud(self):
        hud = [(330.0, 240.0, 470.0, 270.0)]
        paths = {"wren": lambda s: (300.0 + s * 3.0, 300.0), "quill": lambda s: (480.0 - s * 2.6, 306.0)}
        _run(self, paths, 60, hud)

    def test_standing_plates_keep_a_one_pixel_gap(self):
        # Home spots side by side with a shared edge: both plates 38 px wide, sprites 38 px apart.
        _run(self, {"juno": lambda s: (381.0, 300.0), "ivor": lambda s: (419.0, 300.0)}, 3)


if __name__ == "__main__":
    unittest.main()
