"""LEFT-COL: no left column in the main window; a room click opens its topic chat; a failed orchestrator marks its room.

Pure parts here; the Tk window and floor run in a child process (``_left_column_probe.py``).
"""

import subprocess  # noqa: TID251  # the Tk window runs in a child, like test_forge
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

from cli_avatars.app import map_doors, room_warn, toolbar_kit, vault_atelier

ROOT = Path(__file__).resolve().parent.parent


def _agent(aid, **kw):
    base = dict(agent_id=aid, name=aid, status="idle", source="claude", project="atelier", last_seen=0.0,
                failed=False, is_demo=False, subagents=0)
    return SimpleNamespace(**{**base, **kw})


class NoColumn(unittest.TestCase):
    def test_no_topics_toggle(self):
        self.assertNotIn("topics", toolbar_kit.CONTROLS)

    def test_sessions_and_memory_map_open_from_more(self):
        names = [name for name, _label in toolbar_kit.more_views(vault=False)]
        self.assertIn("sessions", names)
        self.assertIn("memmap", names)

    def test_the_dock_modules_are_gone(self):
        app = ROOT / "cli_avatars" / "app"
        for name in ("orch_dock", "door_totals", "door_plaque"):
            self.assertFalse((app / f"{name}.py").exists(), name)
        panes = (app / "dungeon_panes.py").read_text(encoding="utf-8")
        self.assertNotIn('"Topics"', panes)
        self.assertNotIn("_sash_l", panes)


class RoomTopic(unittest.TestCase):
    def test_session_and_task_rooms_name_their_topic(self):
        layout = vault_atelier.layout((("Paint the gate", "paint-the-gate"),))
        self.assertEqual(map_doors.room_topic(layout, "Atelier"), "atelier")
        self.assertEqual(map_doors.room_topic(layout, "Paint the gate"), "task:paint-the-gate")

    def test_corridor_forge_and_unknown_rooms_have_none(self):
        layout = vault_atelier.layout((("Paint the gate", "paint-the-gate"),))
        self.assertIsNone(map_doors.room_topic(layout, "~task-0"))
        self.assertIsNone(map_doors.room_topic(layout, "Forja"))
        self.assertIsNone(map_doors.room_topic(layout, "Nowhere"))
        self.assertIsNone(map_doors.room_topic(None, "Atelier"))

    def test_a_custom_room_uses_its_topic(self):
        layout = {"rooms": [{"name": "Lab", "kind": "custom", "topic": "lab-notes"}]}
        self.assertEqual(map_doors.room_topic(layout, "Lab"), "lab-notes")


class WarnMark(unittest.TestCase):
    def test_a_failed_orchestrator_marks_its_room(self):
        agents = {"a": _agent("a", failed=True), "b": _agent("b"), "c": _agent("c", status="error"),
                  "d": _agent("d", failed=True, is_demo=True)}
        rooms = {"a": "Atelier", "b": "Atelier", "c": "Lab", "d": "Demo"}
        self.assertEqual(room_warn.warned(agents, rooms.get), {"Atelier", "Lab"})

    def test_a_failed_subagent_or_a_roomless_one_marks_nothing(self):
        agents = {"p": _agent("p"), "p_sub_1": _agent("p_sub_1", failed=True, parent_id="p"),
                  "q": _agent("q", failed=True)}
        self.assertEqual(room_warn.warned(agents, {"p": "Atelier"}.get), set())


class Window(unittest.TestCase):
    def test_main_window_map_click_and_mark(self):
        with tempfile.TemporaryDirectory() as data:
            proc = subprocess.run([sys.executable, str(ROOT / "tests" / "_left_column_probe.py"), str(ROOT), data],
                                  cwd=ROOT, capture_output=True, text=True, timeout=120, shell=False)
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for name in ("no left column", "no topics toggle", "sessions view", "memory map view", "room click opens chat",
                     "hand on a title", "title click opens chat", "corridor click opens nothing",
                     "warn mark on its room", "mark goes when fixed"):
            self.assertIn(f"ok {name}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
