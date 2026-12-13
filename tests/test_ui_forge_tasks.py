"""UI-FORGE part B: task notes kept after close, Archive completed in the Kanban, MCP task_update by the copied id.

Pure parts here; the Kanban window runs in a child process (``_ui_forge_tasks_probe.py``).
"""

from __future__ import annotations

import json
import subprocess  # noqa: TID251  # the Tk window runs in a child, like test_ui_forge
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO / "tools"))

import make_vault  # noqa: E402
from cli_avatars.app import orch_rooms, tasks_archive  # noqa: E402
from cli_avatars.app.tasks_edit import TaskEditor  # noqa: E402
from cli_avatars.app.tasks_view import board_cards  # noqa: E402
from cli_avatars_mcp import admin  # noqa: E402
from events import EventRejected  # noqa: E402
from registry import facade  # noqa: E402
from registry.facade import Registry  # noqa: E402
from tests.test_tasks_tab import _files, _seed  # noqa: E402
from vault import layout  # noqa: E402


class _Local(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.dir = Path(temp.name)
        self.ids = _seed(self.dir)
        self.ed = TaskEditor(self.dir, "hooks")
        self.reg = Registry(self.dir)


class Notes(_Local):
    def test_a_note_is_kept_on_the_card_with_who_and_when(self):
        out = self.ed.note(self.ids["wire"], "Lantern oil is in the north shed")
        self.assertEqual(out.errors, {})
        notes = self.reg.task_get(self.ids["wire"])["notes"]
        self.assertEqual([(n["text"], n["by"]) for n in notes], [("Lantern oil is in the north shed", "daniel")])
        self.assertTrue(notes[0]["ts"].endswith("Z"))
        self.assertEqual(self.reg.task_get(self.ids["wire"])["history"][-1]["text"],
                         "Lantern oil is in the north shed")

    def test_empty_or_long_note_is_a_field_error_and_writes_nothing(self):
        before = _files(self.dir)
        self.assertIn("notes", self.ed.note(self.ids["wire"], "  ").errors)
        self.assertIn("notes", self.ed.note(self.ids["wire"], "x" * 1001).errors)
        self.assertEqual(_files(self.dir), before)

    def test_notes_survive_close_and_reopen(self):
        cid = self.ids["wire"]
        self.ed.note(cid, "first")
        self.ed.note(cid, "second")
        self.assertEqual(self.ed.archive(cid).errors, {})
        self.assertNotIn(cid, [c["id"] for c in board_cards(self.dir)])
        out = self.ed.reopen(cid)
        self.assertEqual(out.errors, {})
        self.assertNotIn("archived", out.card["labels"])
        self.assertIn(cid, [c["id"] for c in board_cards(self.dir)])
        self.assertEqual([n["text"] for n in out.card["notes"]], ["first", "second"])

    def test_notes_survive_done_then_back_to_doing(self):
        cid = self.ids["wire"]
        self.ed.note(cid, "kept")
        self.ed.move(cid, "done")
        self.assertEqual([n["text"] for n in self.ed.move(cid, "doing").card["notes"]], ["kept"])


class ArchiveCompleted(_Local):
    def test_every_done_card_on_every_board_is_archived_in_one_call(self):
        self.ed.note(self.ids["ship"], "kept after archive")
        before = {p.name for p in self.dir.rglob("*.json")}
        moved = tasks_archive.archive_done(self.dir)
        self.assertEqual(sorted(moved), sorted([self.ids["ship"], self.ids["old"]]))
        live = {c["id"]: c for c in board_cards(self.dir)}
        self.assertNotIn(self.ids["ship"], live)
        self.assertIn(self.ids["wire"], live)
        self.assertEqual(live[self.ids["wire"]]["column"], "doing")
        self.assertTrue(before <= {p.name for p in self.dir.rglob("*.json")})  # nothing deleted
        self.assertEqual(tasks_archive.archive_done(self.dir), [])

    def test_undo_brings_the_batch_back_with_its_notes(self):
        self.ed.note(self.ids["ship"], "kept after archive")
        moved = tasks_archive.archive_done(self.dir)
        self.assertEqual(sorted(tasks_archive.reopen(self.dir, moved)), sorted(moved))
        live = {c["id"]: c for c in board_cards(self.dir)}
        self.assertEqual(live[self.ids["ship"]]["column"], "done")
        self.assertEqual([n["text"] for n in live[self.ids["ship"]]["notes"]], ["kept after archive"])

    def test_archived_rows_newest_first_for_reopen(self):
        moved = tasks_archive.archive_done(self.dir)
        rows = tasks_archive.archived(self.dir)
        self.assertEqual({r.id for r in rows}, {*moved, self.ids["gone"]})
        self.assertTrue(all(r.title.startswith("Card ") for r in rows))


class _Vault(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        base = Path(temp.name)
        self.root = base / "vault"
        make_vault.make(self.root, "small", 7)
        self.data = base / "data"
        self.data.mkdir()
        self.config = base / "config.json"
        self.config.write_text(json.dumps({"vault": {"root": str(self.root)}}), encoding="utf-8")
        self.kw = {"config_path": self.config, "directory": self.data}
        self.addCleanup(facade.use_vault, None)
        self.project = sorted(p.name for p in (self.root / layout.PROJECTS).iterdir())[0]
        facade.use_vault(self.root)
        self.card = Registry(self.data).task_create(self.project, "Oil the lantern")
        self.note = self.root / layout.PROJECTS / self.project / "tasks" / "oil-the-lantern.md"


class VaultNotes(_Vault):
    def test_notes_on_a_vault_task_survive_close_and_reopen(self):
        ed = TaskEditor(self.data, "hooks")
        self.assertEqual(ed.note(self.card["id"], "Wick is in the drawer").errors, {})
        self.assertIn("Wick is in the drawer", self.note.with_name("oil-the-lantern.chat.md").read_text("utf-8"))
        ed.archive(self.card["id"])
        card = ed.reopen(self.card["id"]).card
        self.assertEqual([n["text"] for n in card["notes"]], ["Wick is in the drawer"])
        self.assertTrue(self.note.is_file())

    def test_a_task_room_opens_its_card(self):
        self.assertEqual(tasks_archive.room_card(self.data, "task:oil-the-lantern"), self.card["id"])
        self.assertIsNone(tasks_archive.room_card(self.data, "task:no-such-task"))
        self.assertIsNone(tasks_archive.room_card(self.data, "hooks"))

    def test_archive_completed_keeps_the_vault_note_in_place(self):
        Registry(self.data).task_move(self.card["id"], "done")
        self.assertIn(self.card["id"], tasks_archive.archive_done(self.data))
        self.assertTrue(self.note.is_file())
        self.assertIn("archived", self.note.read_text("utf-8"))


class TaskUpdate(_Vault):
    def test_status_title_note_and_activity_by_id(self):
        card = admin.task_update(self.card["id"], status="doing", title="Oil the big lantern",
                                 note="Bought oil", activity="pouring oil", **self.kw)
        self.assertEqual((card["column"], card["title"], card["status_note"]),
                         ("doing", "Oil the big lantern", "pouring oil"))
        self.assertEqual([n["text"] for n in card["notes"]], ["Bought oil"])
        rooms = {c["topic"]: c for c in orch_rooms.vault_cards(self.root)}
        self.assertEqual(rooms["task:oil-the-lantern"]["status_note"], "pouring oil")

    def test_one_field_at_a_time(self):
        admin.task_update(self.card["id"], activity="reading the map", **self.kw)
        card = admin.task_update(self.card["id"], note="map is old", **self.kw)
        self.assertEqual((card["column"], card["status_note"]), ("todo", "reading the map"))

    def test_done_unknown_status_and_empty_calls_are_refused(self):
        for kw in ({"status": "done"}, {"status": "later"}, {}, {"title": " "}, {"note": "x" * 5000}):
            with self.subTest(kw=kw), self.assertRaises(EventRejected):
                admin.task_update(self.card["id"], **kw, **self.kw)
        with self.assertRaises(EventRejected) as caught:
            admin.task_update("00000000-0000-4000-8000-0000000000ff", note="x", **self.kw)
        self.assertEqual(caught.exception.reason, "missing")


class TaskUpdateLocal(unittest.TestCase):
    def test_without_a_vault_the_local_board_and_its_room_sign(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = Path(tmp)
            ids = _seed(data)
            config = data / "config.json"
            config.write_text("{}", encoding="utf-8")
            admin.task_update(ids["wait"], status="review", config_path=config, directory=data)
            admin.task_update(ids["wire"], activity="tying knots", config_path=config, directory=data)
            cards = board_cards(data)
            lines, _amber = orch_rooms.door_sign("hooks", cards, raw=True)
            self.assertEqual(lines[2], "tying knots")


class Server(unittest.TestCase):
    def test_server_and_guide_list_task_update(self):
        text = (REPO / "cli_avatars_mcp" / "server.py").read_text(encoding="utf-8")
        self.assertTrue("def task_update(" in text)
        from cli_avatars_mcp import guide

        self.assertIn("task_update", {name for _title, names in guide.GROUPS for name in names})


class Window(unittest.TestCase):
    def test_archive_button_notes_and_reopen_off_screen(self):
        with tempfile.TemporaryDirectory() as tmp:
            ids = _seed(Path(tmp))
            work = Path(tmp) / "work"
            work.mkdir()
            out = subprocess.run(
                [sys.executable, str(REPO / "tests" / "_ui_forge_tasks_probe.py"), str(REPO), tmp, str(work),
                 ids["ship"], ids["wire"]],
                capture_output=True, text=True, timeout=120,
            )
        if out.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        self.assertIn("ok done", out.stdout)


if __name__ == "__main__":
    unittest.main()
