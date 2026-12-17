"""MVP.4: the task detail panel's note, checklist, related notes, autosave and exchange log. No Tk."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from chat_context.attach import Rejected  # noqa: E402
from cli_avatars.app import task_detail  # noqa: E402
from vault import exchange, room_read, task_note  # noqa: E402

NOTE = "---\ntitle: Pulir la lente\nstatus: doing\n---\n\n# Pulir la lente\n\nQuitar el polvo.\n"


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


class TaskDetailTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name) / "vault"
        self.rel = "1-Projects/faro/tasks/pulir-lente.md"
        self.note = self.root / self.rel
        self.note.parent.mkdir(parents=True)
        self.note.write_text(NOTE, encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def test_note_edit_round_trip(self):
        path = task_note.note_path(self.root, self.rel)
        self.assertEqual(path, self.note)
        text, stamp = task_note.load(path)
        task_note.save(path, text + "Con paño seco.\n", stamp)
        self.assertEqual(self.note.read_text(encoding="utf-8"), NOTE + "Con paño seco.\n")
        with self.assertRaises(ValueError):
            task_note.note_path(self.root, "../fuera.md")

    def test_frontmatter_stays_out_of_the_editor(self):
        head, body = task_note.split(NOTE)
        self.assertEqual(head, "---\ntitle: Pulir la lente\nstatus: doing\n---\n\n")
        self.assertTrue(body.startswith("# Pulir la lente"))
        self.assertEqual(head + body, NOTE)
        self.assertEqual(task_note.split("# Sin cabecera\n"), ("", "# Sin cabecera\n"))
        self.assertEqual(task_note.split("---\nabierta\n"), ("", "---\nabierta\n"))

    def test_room_folder_entry_edits_its_task_md(self):
        room = self.root / "1-Projects" / "faro" / "tasks" / "farol"
        room.mkdir()
        (room / "TASK.md").write_text("# Farol\n", encoding="utf-8")
        self.assertEqual(task_note.note_path(self.root, "1-Projects/faro/tasks/farol"), room / "TASK.md")
        self.assertEqual(task_note.room_dir(room / "TASK.md"), room)
        self.assertEqual(task_note.room_dir(self.note), self.note.with_suffix(""))

    def test_related_note_is_created_and_linked(self):
        text, _ = task_note.load(self.note)
        out, made = task_note.add_related(self.note, text, "Medidas del cristal")
        self.assertEqual(made, self.note.with_suffix("") / "medidas-del-cristal.md")
        self.assertTrue(made.read_text(encoding="utf-8").startswith("# Medidas del cristal"))
        self.assertIn("## Notas relacionadas\n\n- [Medidas del cristal](pulir-lente/medidas-del-cristal.md)\n", out)
        again, second = task_note.add_related(self.note, out, "Medidas del cristal")
        self.assertEqual(second.name, "medidas-del-cristal-2.md")
        self.assertEqual(again.count("- [Medidas del cristal]"), 2)

    def test_checklist_add_and_toggle(self):
        text = task_note.add_item(NOTE, "Lente sin rayas")
        text = task_note.add_item(text, "Foto del antes y después")
        self.assertIn("## Checklist de cierre\n\n- [ ] Lente sin rayas\n- [ ] Foto del antes y después\n", text)
        self.assertEqual(task_note.checklist(text), [(False, "Lente sin rayas"), (False, "Foto del antes y después")])
        text = task_note.toggle(text, 1)
        self.assertIn("- [x] Foto del antes y después", text)
        self.assertEqual(task_note.checklist(task_note.toggle(text, 1))[1], (False, "Foto del antes y después"))
        other = "# T\n\n## Open questions\n\n- [ ] Q: ¿cuándo?\n"
        self.assertEqual(task_note.checklist(other), [])
        crlf = task_note.add_item(other.replace("\n", "\r\n"), "Uno")
        self.assertNotIn("\n", crlf.replace("\r\n", ""))

    def test_autosave_waits_for_the_interval(self):
        clock = Clock()
        self.assertEqual(task_detail.autosave_s({}), 300.0)
        self.assertEqual(task_detail.autosave_s({"ui": {"autosave_min": 2}}), 120.0)
        self.assertEqual(task_detail.autosave_s({"ui": {"autosave_min": 0}}), 300.0)
        draft = task_detail.Draft(self.note, 300.0, clock)
        draft.edit(draft.text + "Uno.\n")
        clock.now += 299
        self.assertEqual(draft.tick(), task_detail.CLEAN)
        self.assertNotIn("Uno.", self.note.read_text(encoding="utf-8"))
        clock.now += 1
        self.assertEqual(draft.tick(), task_detail.SAVED)
        self.assertIn("Uno.", self.note.read_text(encoding="utf-8"))

    def test_flush_writes_at_once_before_a_wake(self):
        draft = task_detail.Draft(self.note, 300.0, Clock())
        draft.edit(draft.text + "Antes del Wake.\n")
        self.assertEqual(draft.flush(), task_detail.SAVED)
        self.assertIn("Antes del Wake.", self.note.read_text(encoding="utf-8"))
        self.assertEqual(draft.flush(), task_detail.CLEAN)

    def test_change_on_disk_reloads_or_reports_a_conflict(self):
        draft = task_detail.Draft(self.note, 300.0, Clock())
        self.note.write_text(NOTE + "Obsidian.\n", encoding="utf-8")
        self.assertEqual(draft.flush(), task_detail.RELOADED)
        self.assertIn("Obsidian.", draft.text)
        draft.edit(draft.text + "Mío.\n")
        self.note.write_text(NOTE + "Otra vez.\n", encoding="utf-8")
        self.assertEqual(draft.flush(), task_detail.CONFLICT)
        self.assertIn("Mío.", draft.text)
        self.assertNotIn("Mío.", self.note.read_text(encoding="utf-8"))
        self.assertEqual(draft.overwrite(), task_detail.SAVED)
        self.assertIn("Mío.", self.note.read_text(encoding="utf-8"))

    def test_exchange_entry_and_attachment_pointer(self):
        room = task_note.room_dir(self.note)
        exchange.add(room, "puntos", "Revisar el marco.\n# no es un título", when=0)
        source = Path(self.tmp.name) / "plano.png"
        source.write_bytes(b"\x89PNG fake")
        found = exchange.attach(room, source, when=0)
        self.assertEqual((room / "resources" / "plano.png").read_bytes(), b"\x89PNG fake")
        rows = exchange.entries(room)
        self.assertEqual([r["kind"] for r in rows], ["puntos", "puntos"])
        self.assertIn("\\# no es", (room / "exchange.md").read_text(encoding="utf-8"))
        self.assertEqual(rows[0]["text"], "Revisar el marco.\n# no es un título")
        self.assertIn(found.rel, rows[1]["text"])
        self.assertEqual(found.rel, "resources/plano.png")
        with self.assertRaises(ValueError):
            exchange.add(room, "chat", "x")

    def test_attachment_traversal_and_size_are_rejected(self):
        room = task_note.room_dir(self.note)
        evil = Path(self.tmp.name) / "a.txt"
        evil.write_text("x", encoding="utf-8")
        with self.assertRaises(Rejected):
            exchange.attach(room, Path(self.tmp.name) / ".." / "nope" / "missing.txt")
        from chat_context import attach as attach_mod

        with self.assertRaises(Rejected):
            attach_mod.attach(evil, room, name="../../escape.txt")
        big = Path(self.tmp.name) / "big.txt"
        big.write_bytes(b"x" * 2048)
        with self.assertRaises(Rejected) as caught:
            exchange.attach(room, big, limit=1024)
        self.assertEqual(caught.exception.reason, "size")
        self.assertFalse((self.root.parent / "escape.txt").exists())

    def test_reader_skips_the_exchange_related_and_resources(self):
        room = task_note.room_dir(self.note)
        exchange.add(room, "novedades", "Hecho el pulido.")
        task_note.add_related(self.note, NOTE, "Medidas")
        (room / "resources").mkdir(exist_ok=True)
        (room / "resources" / "a.md").write_text("# a\n", encoding="utf-8")
        rels = [r.rel for r in room_read.rooms(self.root)]
        self.assertEqual(rels, [self.rel])
        detail = room_read.room(self.root, self.rel)
        self.assertIn("a.md", detail.resources)


if __name__ == "__main__":
    unittest.main()
