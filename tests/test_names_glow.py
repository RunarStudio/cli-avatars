"""NAMES-GLOW: plates stick to their avatar and hide out of view; off-view avatars glow on the edge, blinking when they need you."""

from __future__ import annotations

import subprocess  # noqa: TID251  # the Tk floor runs in a child, like test_bot_doing
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.app import edge_glow, nameplates  # noqa: E402

SIZE = (800, 600)


class _Scene:
    def __init__(self) -> None:
        self.made, self.writes, self.items, self.next = 0, [], {}, 1

    def winfo_width(self):
        return SIZE[0]

    def winfo_height(self):
        return SIZE[1]

    def create_image(self, x, y, **kw):
        self.made += 1
        self.items[self.next] = [x, y]
        self.next += 1
        return self.next - 1

    def itemconfigure(self, item, **kw):
        self.writes.append(("conf", item, tuple(kw)))

    def coords(self, item, *xy):
        if not xy:
            return list(self.items[item])
        self.writes.append(("coords", item, xy))
        self.items[item] = list(xy)

    def delete(self, item):
        self.writes.append(("delete", item))
        self.items.pop(item, None)

    def tag_bind(self, *_a):
        return "bound"

    def find_withtag(self, _tag):
        return tuple(self.items)

    def find_all(self):
        return tuple(self.items)

    def tag_raise(self, *_a):
        self.writes.append(("raise",))


def _avatar(name):
    return SimpleNamespace(aw=48, ah=48, plate_text=lambda: f"{name}\nidle")


def _size(_scene, text):
    return 8 * len(text.split("\n")[0]) + 6, 22


def _seat(spots, scene=None):
    avs = {aid: _avatar(aid) for aid in spots}
    with patch.object(nameplates, "plate_pixels", _size):
        nameplates.seat_inside(scene or _Scene(), sorted(avs), spots, avs, None)
    return avs


class NamesStickToAvatars(unittest.TestCase):
    def test_an_avatar_out_of_view_has_no_plate(self):
        for spot in ((1200.0, 300.0), (-200.0, 300.0), (400.0, -150.0), (400.0, 900.0), (1500.0, 1400.0)):
            with self.subTest(spot):
                avs = _seat({"mira": (400.0, 300.0), "orin": spot})
                self.assertEqual(avs["orin"]._plate_mode, nameplates.HIDDEN)
                self.assertIsNone(avs["orin"]._label_box)
                self.assertIsNotNone(avs["mira"]._label_box)

    def test_names_never_pile_on_the_edge(self):
        avs = _seat({"a": (1100.0, 200.0), "b": (1300.0, 240.0), "c": (1500.0, 300.0)})
        self.assertTrue(all(av._label_box is None for av in avs.values()))

    def test_off_view_avatars_get_no_plus_chip(self):
        scene = _Scene()
        _seat({"a": (1100.0, 200.0), "b": (1120.0, 205.0)}, scene)
        self.assertFalse(getattr(scene, "_plate_more", None))

    def test_the_plate_moves_with_its_avatar_on_a_pan_and_comes_back_in_view(self):
        avs = {"mira": _avatar("mira")}
        seen = []
        with patch.object(nameplates, "plate_pixels", _size):
            for x in (300.0, 420.0, 640.0, 1100.0, 500.0):
                nameplates.seat_inside(_Scene(), ["mira"], {"mira": (x, 300.0)}, avs, None)
                box = avs["mira"]._label_box
                seen.append(None if box is None else box[0] - int(x - 24))
        self.assertEqual(seen[:3], [seen[0]] * 3)
        self.assertIsNone(seen[3])
        self.assertEqual(seen[4], seen[0])


class EdgeGlowShape(unittest.TestCase):
    def test_no_glow_while_every_avatar_is_in_view(self):
        self.assertEqual(edge_glow.glows([("a", (10, 10, 58, 58)), ("b", (760, 560, 808, 608))], SIZE), [])

    def test_one_glow_toward_each_off_view_avatar(self):
        found = edge_glow.glows([("e", (1200, 276, 1248, 324)), ("w", (-300, 276, -252, 324)),
                                 ("n", (376, -400, 424, -352)), ("s", (376, 900, 424, 948))], SIZE)
        self.assertEqual({(g.side, g.x, g.y) for g in found},
                         {("right", 800, 300), ("left", 0, 300), ("top", 400, 0), ("bottom", 400, 600)})

    def test_close_glows_merge_and_far_ones_stay_apart(self):
        found = edge_glow.glows([("a", (1200, 100, 1248, 148)), ("b", (1210, 130, 1258, 178)),
                                 ("c", (1200, 520, 1248, 568))], SIZE)
        self.assertEqual(sorted(g.ids for g in found), [("a", "b"), ("c",)])

    def test_a_glow_stays_off_the_corners(self):
        side, x, y = edge_glow.edge_point(5000.0, -5000.0, SIZE)
        self.assertIn(side, ("top", "right"))
        self.assertTrue(edge_glow.CORNER <= x <= SIZE[0] and 0 <= y <= SIZE[1] - edge_glow.CORNER)

    def test_needing_marks_the_glow_and_its_avatar_leads_the_click(self):
        found = edge_glow.glows([("a", (1200, 100, 1248, 148)), ("b", (1210, 130, 1258, 178))], SIZE, {"b"})
        self.assertTrue(found[0].needs)
        self.assertEqual(found[0].ids[0], "b")
        self.assertEqual(found[0].goal, (1234.0, 154.0))

    def test_art_is_blue_and_green_at_the_ends_of_the_blink(self):
        blue, green = edge_glow.art("top", 0), edge_glow.art("top", edge_glow.STEPS)
        lit = blue[..., 3] > 0
        self.assertGreater(blue[..., 2][lit].mean(), blue[..., 1][lit].mean())
        self.assertGreater(green[..., 1][lit].mean(), green[..., 2][lit].mean())
        self.assertEqual(blue.shape[:2], (edge_glow.DEPTH, 2 * edge_glow.LENGTH))
        self.assertEqual(edge_glow.art("left", 0).shape[:2], (2 * edge_glow.LENGTH, edge_glow.DEPTH))
        self.assertGreater(blue[0, edge_glow.LENGTH, 3], blue[-1, 0, 3])

    def test_the_blink_is_a_calm_breath(self):
        steps = [edge_glow.step(t / 100.0) for t in range(int(edge_glow.PERIOD_S * 100))]
        self.assertEqual((steps[0], max(steps), min(steps)), (0, edge_glow.STEPS, 0))
        changes = sum(1 for a, b in zip(steps, steps[1:]) if a != b)
        self.assertLessEqual(changes, 2 * edge_glow.STEPS)
        self.assertGreaterEqual(edge_glow.PERIOD_S, 1.5)


class EdgeGlowWrites(unittest.TestCase):
    def _view(self):
        return SimpleNamespace(scene=_Scene())

    def _frames(self, view, found, times):
        with patch.object(edge_glow, "_photo", lambda _scene, key: key):
            for now in times:
                edge_glow._show(view, found, now)

    def test_a_still_glow_writes_nothing_after_it_is_made(self):
        view = self._view()
        found = edge_glow.glows([("a", (1200, 100, 1248, 148))], SIZE)
        self._frames(view, found, [0.0])
        view.scene.writes.clear()
        self._frames(view, found, [i * 0.05 for i in range(1, 60)])
        self.assertEqual((view.scene.made, [w for w in view.scene.writes if w[0] != "raise"]), (1, []))

    def test_a_needing_glow_swaps_its_image_only_on_a_step(self):
        view = self._view()
        found = edge_glow.glows([("a", (1200, 100, 1248, 148))], SIZE, {"a"})
        times = [i * 0.05 for i in range(int(edge_glow.PERIOD_S / 0.05))]
        self._frames(view, found, times)
        swaps = [w for w in view.scene.writes if w[0] == "conf"]
        self.assertEqual(len(swaps), sum(1 for a, b in zip(times, times[1:])
                                         if edge_glow.step(a) != edge_glow.step(b)))
        self.assertGreater(len(swaps), 0)

    def test_glows_go_when_the_avatars_come_into_view(self):
        view = self._view()
        self._frames(view, edge_glow.glows([("a", (1200, 100, 1248, 148))], SIZE), [0.0])
        self._frames(view, [], [0.1])
        self.assertEqual(view.scene.items, {})


class RealFloor(unittest.TestCase):
    def test_real_dungeon_names_hide_and_glow_off_view(self):
        with tempfile.TemporaryDirectory() as data:
            proc = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_names_glow_probe.py"), str(ROOT), data],
                cwd=ROOT, capture_output=True, text=True, timeout=240, shell=False,
            )
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout[-3000:] + proc.stderr[-3000:])
        for name in ("in view: plates, no glow", "zoomed away: no plate on the edge", "zoomed away: one glow each way",
                     "needs you: the glow blinks", "a click on the glow brings the avatar into view"):
            self.assertIn(f"ok {name}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
