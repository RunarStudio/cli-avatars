"""T2557: idle CPU. Minimized or in the tray, the Dungeon's rooms are not painted; restore paints on the next tick.

No tkinter in-process: the paint modules are stand-ins.
"""

import sys
import unittest
from contextlib import ExitStack
from types import ModuleType, SimpleNamespace
from unittest import mock

import cli_avatars.app as app_pkg
from cli_avatars.app import pool


class _Book:
    def __init__(self):
        self.painted = self.noted = 0

    def tick(self, *_a):
        return None

    def draw_inside(self):
        self.painted += 1

    def note_positions(self):
        self.noted += 1


def _app(root_state):
    return SimpleNamespace(root=SimpleNamespace(state=lambda: root_state), places=_Book(), avatars={})


def _frame():
    return SimpleNamespace(agents={}, floors=[], walls=[], floor_hwnds={}, steers={})


class HiddenDungeonPaintTests(unittest.TestCase):
    def setUp(self):
        self.painted = []
        fakes = {}
        for name in ("status_ink", "timelapse_view", "dungeon_nav"):
            mod = ModuleType("cli_avatars.app." + name)
            mod.sweep = mod.paint = lambda _book, _n=name: self.painted.append(_n)
            fakes[name] = mod
        stack = ExitStack()
        self.addCleanup(stack.close)
        stack.enter_context(mock.patch.dict(sys.modules, {"cli_avatars.app." + n: m for n, m in fakes.items()}))
        for n, m in fakes.items():
            stack.enter_context(mock.patch.object(app_pkg, n, m, create=True))

    def test_minimized_or_tray_skips_the_room_paint_and_keeps_desktop_positions(self):
        for state in ("iconic", "withdrawn"):
            app = _app(state)
            for _ in range(5):
                pool.step_avatars(app, _frame())
            self.assertEqual(app.places.painted, 0, state)
            self.assertEqual(app.places.noted, 5, state)
        self.assertEqual(self.painted, [])

    def test_restore_paints_on_the_next_tick(self):
        app = _app("iconic")
        pool.step_avatars(app, _frame())
        app.root = SimpleNamespace(state=lambda: "normal")
        pool.step_avatars(app, _frame())
        self.assertEqual(app.places.painted, 1)
        self.assertEqual(self.painted, ["status_ink", "timelapse_view", "dungeon_nav"])


if __name__ == "__main__":
    unittest.main()
