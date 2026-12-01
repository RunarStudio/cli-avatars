"""ORDERS: the static Orders scroll beside the throne, each open task with its bot; a click opens the Board."""

from __future__ import annotations

import subprocess  # noqa: TID251  # the Tk tab runs in a child, like test_board_tab
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import numpy as np  # noqa: E402

from cli_avatars.app import throne_model as tm  # noqa: E402
from cli_avatars.app import throne_orders as to  # noqa: E402
from cli_avatars.app.throne_art import RoomScene, ThroneArt, load_kit  # noqa: E402


def card(column, title, assignee=None, updated="2026-11-20T10:00:00Z"):
    return {"column": column, "title": title, "assignee": assignee, "updated": updated, "checklist": []}


CARDS = [
    card("todo", "Map the lower crypt", "moss@vault", "2026-11-30T09:00:00Z"),
    card("doing", "Forge the east gate runes", "ember@forge", "2026-11-30T10:00:00Z"),
    card("done", "Light the beacons", "ember", "2026-11-30T11:00:00Z"),
    card("blocked", "Bridge the chasm", "flint", "2026-11-30T07:00:00Z"),
    card("review", "Sweep catacombs", "quill", "2026-11-30T08:00:00Z"),
]


def overlap(a, b) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def tag_box(x, y, text):
    w = len(text) * 4 + 5
    return (x - (w >> 1), y - 5, x - (w >> 1) + w, y + 4)


class Model(unittest.TestCase):
    def test_open_tasks_with_their_bot_in_order(self):
        rows = to.orders(CARDS).rows
        self.assertEqual([(r.title, r.who) for r in rows],
                         [("FORGE THE", "EMBER"), ("BRIDGE THE", "FLINT"), ("SWEEP CATACO", "QUILL"),
                          ("MAP THE", "MOSS")])
        self.assertEqual([r.cut for r in rows], [True, True, True, True])
        self.assertEqual(to.orders(CARDS).more, 0)
        self.assertNotIn("LIGHT THE BEACONS", [r.title for r in rows])
        self.assertEqual(rows[0].color, tm.STATE_COLOR["busy"])

    def test_unclaimed_task_says_so(self):
        rows = to.orders([card("todo", "Count the vault coins")]).rows
        self.assertEqual([(r.title, r.who) for r in rows], [("COUNT THE", to.NOBODY)])

    def test_more_tasks_than_rows_end_with_plus_n(self):
        many = [card("todo", f"Sweep hall {n} and the long east stair", f"bot{n}") for n in range(to.ROWS + 3)]
        found = to.orders(many)
        self.assertEqual((len(found.rows), found.more), (to.ROWS, 3))
        texts = [text for text, _ink in to.ink_lines(found)]
        self.assertEqual(texts[-1], "+3 MORE")
        self.assertTrue(all(len(r.title) <= to.TITLE_CHARS and len(r.who) <= tm.NAME_CHARS for r in found.rows))
        width = max(len(t) for t in texts) * 4 - 1
        self.assertLessEqual(width, to.PAPER_W - 4)

    def test_empty_state_reads_clearly(self):
        for cards in ([], [card("done", "Light the beacons", "ember")], None):
            found = to.orders(cards)
            self.assertEqual((found.rows, found.more), ((), 0))
            self.assertEqual([text for text, _ink in to.ink_lines(found)], [to.EMPTY])
        self.assertEqual(to.EMPTY, "NOTHING OPEN")

    def test_title_is_one_string(self):
        self.assertEqual(to.TITLE, "ORDERS")


def scene(cards):
    return RoomScene(tm.seat([]), tm.board_columns(cards), tm.lights([]), {}, orders=to.orders(cards))


class Place(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.art = ThroneArt(load_kit())
        x, y, mask = to.footprint(to.orders(CARDS))
        cls.mask = np.zeros((tm.HEIGHT, tm.WIDTH), bool)
        cls.mask[y:y + mask.shape[0], x:x + mask.shape[1]] = mask

    def shape(self, key, u, v, z):
        s = self.art._piece(key)
        x, y = tm.iso(u, v, z)
        out = np.zeros((tm.HEIGHT, tm.WIDTH), bool)
        out[y - s.ay:y - s.ay + s.h, x - s.ax:x - s.ax + s.w] = s.data[..., 3] > 200
        return out

    def test_beside_the_throne(self):
        throne = self.shape("throne", 0.45, 3.9, 0.75)
        self.assertFalse(np.any(throne & self.mask), "the scroll covers the throne")
        ys, xs = np.nonzero(self.mask)
        ty, tx = np.nonzero(throne)
        self.assertLessEqual(xs.min() - tx.max(), 4)
        self.assertGreater(xs.min(), tx.min())
        self.assertTrue(ys.min() < ty.max() and ty.min() < ys.max())
        self.assertEqual(self.mask.sum(), to.cover(tm.WIDTH, tm.HEIGHT).sum())

    def test_clear_of_door_plates_and_hud(self):
        lord = tm.iso(0.6, 5, 4.75)
        blocked = [tm.door_box(), tag_box(*lord, "W" * tm.NAME_CHARS)]
        for u, v in tm.AGENT_SPOTS:
            x, y = tm.iso(u + 0.5, v + 0.5)
            blocked.append(tag_box(x, y - 37, "W" * tm.NAME_CHARS + " NEEDS THE GUEST"))
        blocked += [(12, 14, 200, 42), (446, 12, 446 + 5 * 61 + 5, 122), (8, 356, 150, 450), (632, 126, 752, 150)]
        door = tm.iso(tm.DOOR_U + 0.8, tm.WALL_T, 3.5)
        blocked.append((door[0] + 44, door[1] - 26, door[0] + 44 + 80, door[1] - 26 + 19))
        for x0, y0, x1, y1 in blocked:
            self.assertFalse(self.mask[y0:y1, x0:x1].any(), f"{(x0, y0, x1, y1)}")
        x0, y0, x1, y1 = to.box()
        self.assertTrue(self.mask[y0:y1, x0:x1].mean() > 0.6)

    def test_depth_between_the_shelf_and_the_lords_helpers(self):
        self.assertGreater(to.DEPTH, 0.05 + 1.0 + 1)
        self.assertGreater(to.DEPTH, 1.5 + 0.9 + 1)
        for u, v, _z in tm.LORD_SUB_SPOTS:
            self.assertLess(to.DEPTH, u + v + 1.1)
        self.assertLess(to.DEPTH, 6.2)

    def test_hit(self):
        x0, y0, x1, y1 = to.box()
        self.assertTrue(to.hit((x0 + x1) / 2, (y0 + y1) / 2))
        self.assertTrue(to.hit(x0 + 1, y1 - 1))
        self.assertFalse(to.hit(x0 - 2, y0))
        self.assertFalse(to.hit(*tm.iso(1.2, 5, 2)))
        door = tm.door_box()
        self.assertFalse(to.hit((door[0] + door[2]) / 2, (door[1] + door[3]) / 2))
        self.assertFalse(to.hit(tm.WIDTH / 2, tm.HEIGHT - 20))


class Drawn(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.art = ThroneArt(load_kit())
        cls.mask = to.cover(tm.WIDTH, tm.HEIGHT)

    def pixels(self, image):
        return np.asarray(image)[..., :3][self.mask].astype(int)

    def test_static_and_follows_the_tasks(self):
        frames = self.art.render(scene(CARDS))
        first = self.pixels(frames[0])
        for other in frames[1:]:
            self.assertTrue(np.array_equal(first, self.pixels(other)), "the scroll moves between frames")
        self.assertTrue(np.array_equal(first, self.pixels(self.art.render(scene(CARDS), 1)[0])))
        moved = [dict(c, assignee="moss") if c["column"] == "doing" else c for c in CARDS]
        self.assertFalse(np.array_equal(first, self.pixels(self.art.render(scene(moved), 1)[0])))
        self.assertFalse(np.array_equal(first, self.pixels(self.art.render(scene([]), 1)[0])))

    def test_drawn_as_a_scroll_not_a_box(self):
        drawn = self.pixels(self.art.render(scene(CARDS), 1)[0])
        self.assertGreater(len({tuple(p) for p in drawn}), 24)
        parchment = (drawn[:, 0] > 150) & (drawn[:, 0] > drawn[:, 2] + 30)
        self.assertGreater(parchment.mean(), 0.5)
        x0, y0, x1, y1 = to.box()
        rows = self.mask[y0:y1, x0:x1].sum(axis=1)
        self.assertGreater(rows.max() - rows.min(), 6, "rolled ends and rod are wider than the paper")


class Tab(unittest.TestCase):
    def test_throne_tab_scroll_off_screen(self):
        with tempfile.TemporaryDirectory() as tmp:
            proc = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_orders_scroll_probe.py"), str(ROOT), tmp],
                cwd=ROOT, capture_output=True, text=True, timeout=120, shell=False,
            )
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for name in ("room drawn", "scroll rows", "idle writes nothing", "assignee change redraws once",
                     "click elsewhere stays", "click opens the board", "hand cursor"):
            self.assertIn(f"ok {name}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
