"""UI-FORGE part A: the Dungeon map is the main window; Tasks is a Kanban window, the rest opens from rooms or ⋯.

Pure parts here; the Tk window runs in a child process (``_ui_forge_probe.py``).
"""

import subprocess  # noqa: TID251  # the Tk window runs in a child, like test_tasks_tab
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from cli_avatars.app import map_doors, toolbar_kit, vault_atelier
from cli_avatars.app.tasks_view import open_tasks
from tests.test_tasks_tab import _seed

ROOT = Path(__file__).resolve().parent.parent
OLD_TABS = {"dungeon", "tasks", "throne", "recap", "mailroom", "repos", "projects", "memory", "forum", "log", "para"}


def _middle(box):
    return ((box[0] + box[2]) / 2.0, (box[1] + box[3]) / 2.0)


def _throne_layout():
    return {"rooms": [{"name": "Hall", "origin": [0, 0], "size": [10, 8], "throne": True}]}


def _app(layout, corner=(100.0, 50.0, 2)):
    shown = []
    painter = SimpleNamespace(layout=layout, _corner=lambda: corner)
    dungeon = SimpleNamespace(scene=SimpleNamespace(_rooms_painter=painter), _center="dungeon",
                              show_center=shown.append)
    return SimpleNamespace(dungeon=dungeon), shown


class MapDoors(unittest.TestCase):
    def test_atelier_board_opens_the_kanban(self):
        doors = dict(map_doors.boxes(vault_atelier.layout()))
        self.assertEqual({name for name in doors if not name.startswith("forge")}, {"tasks"})
        x, y = _middle(doors["tasks"])
        self.assertEqual(map_doors.hit(vault_atelier.layout(), (0.0, 0.0, 1), x, y), "tasks")
        self.assertIsNone(map_doors.hit(vault_atelier.layout(), (0.0, 0.0, 1), x + 400, y + 400))

    def test_throne_room_throne_opens_the_throne(self):
        doors = dict(map_doors.boxes(_throne_layout()))
        self.assertEqual(set(doors), {"throne"})
        box = doors["throne"]
        self.assertTrue(box[2] - box[0] > 8 and box[3] - box[1] > 8, box)

    def test_open_at_maps_canvas_to_world_and_opens(self):
        layout = vault_atelier.layout()
        app, shown = _app(layout)
        wx, wy = _middle(dict(map_doors.boxes(layout))["tasks"])
        self.assertTrue(map_doors.open_at(app, 100.0 + wx * 2, 50.0 + wy * 2))
        self.assertEqual(shown, ["tasks"])
        self.assertFalse(map_doors.open_at(app, 100.0 + wx * 2 + 900, 50.0 + wy * 2))
        self.assertEqual(shown, ["tasks"])

    def test_hand_cursor_only_on_entering_and_leaving_a_door(self):
        app, _shown = _app(vault_atelier.layout())
        written = []
        app.dungeon.scene.config = lambda **kw: written.append(kw["cursor"])
        wx, wy = _middle(dict(map_doors.boxes(vault_atelier.layout()))["tasks"])
        on, off = (100.0 + wx * 2, 50.0 + wy * 2), (100.0 + wx * 2 + 900, 50.0 + wy * 2)
        for x, y in (off, on, on, off, off):
            map_doors.hover(app.dungeon, x, y)
        self.assertEqual(written, ["hand2", ""])

    def test_no_painter_or_other_center_opens_nothing(self):
        app, shown = _app(vault_atelier.layout(), corner=None)
        self.assertFalse(map_doors.open_at(app, 10, 10))
        app, shown = _app(vault_atelier.layout())
        app.dungeon._center = "recap"
        wx, wy = _middle(dict(map_doors.boxes(vault_atelier.layout()))["tasks"])
        self.assertFalse(map_doors.open_at(app, 100.0 + wx * 2, 50.0 + wy * 2))
        self.assertEqual(shown, [])


class MoreMenu(unittest.TestCase):
    def test_every_former_tab_stays_reachable(self):
        plain = [name for name, _label in toolbar_kit.more_views(vault=False)]
        vault = [name for name, _label in toolbar_kit.more_views(vault=True)]
        self.assertEqual(plain, ["throne", "recap", "mailroom", "repos", "projects", "memory", "sessions", "memmap"])
        self.assertEqual(vault, plain + ["forum", "log", "para"])
        self.assertEqual(OLD_TABS - {"dungeon", "tasks"}, set(vault) - {"sessions", "memmap"})

    def test_tasks_and_more_are_panel_controls(self):
        self.assertEqual(toolbar_kit.kind("board"), toolbar_kit.PANEL)
        self.assertEqual(toolbar_kit.kind("more"), toolbar_kit.PANEL)


class OpenTasks(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self._tmp.name)
        self.ids = _seed(self.dir)

    def tearDown(self):
        self._tmp.cleanup()

    def test_open_and_pending_cards_with_their_ids(self):
        rows = open_tasks(self.dir)
        self.assertEqual([r.column for r in rows], ["doing", "blocked", "review", "todo", "todo", "todo", "todo"])
        self.assertEqual({r.id for r in rows}, {self.ids[k] for k in ("wire", "wait", "check", "plan", "other",
                                                                          "art", "loose")})
        self.assertEqual(rows[0].title, "Card wire")


class Window(unittest.TestCase):
    def test_main_window_kanban_and_menu_off_screen(self):
        with tempfile.TemporaryDirectory() as tmp:
            ids = _seed(Path(tmp))
            work = Path(tmp) / "work"
            work.mkdir()
            out = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_ui_forge_probe.py"), str(ROOT), tmp, str(work), ids["wire"]],
                capture_output=True, text=True, timeout=120,
            )
        if out.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        self.assertIn("ok done", out.stdout)


if __name__ == "__main__":
    unittest.main()
