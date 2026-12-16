"""CHAT-CARD.5: the old pack's pins as pinned notes of the index, a board card's room folder made on its first
attachment, the flag off unchanged. No Tk.

Made-up board only (a lighthouse project). The Tk side (the dark card, the dark sheet, a board card's room files)
runs in ``_chat_card_probe.py``, out of process.
"""

import subprocess  # noqa: TID251  # runs the Tk probe out of process
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import context_packs  # noqa: E402
from chat_context import attach, pinned, rooms, using  # noqa: E402
from chat_context import index as ix  # noqa: E402
from chat_context.retriever import ContextRetriever, Task  # noqa: E402

ON = {"chat": {"bubbles": True, "index": True}}
PINS = (("decisions", "Usamos queroseno, nunca aceite de ballena"), ("links", "https://example.org/faro/manual"),
        ("summary", "La lámpara grande gira desde el lunes"), ("files", "docs/lampara.md"))


def _rows(db: Path) -> list:
    made = ix.Index(db, None)
    try:
        return sorted(made.conn.execute("SELECT path, kind, text, hash, ts FROM chunks").fetchall())
    finally:
        made.close()


class Board(unittest.TestCase):
    def setUp(self):
        from registry import facade, task_chats
        from topics import set_topic

        self._tmp = tempfile.TemporaryDirectory()
        self.work = Path(self._tmp.name)
        self.data = self.work / "data"
        self.data.mkdir()
        facade.use_vault(None)
        set_topic(self.data, "faro-norte", title="Faro norte", project="faro", status="open")
        self.reg = facade.Registry(self.data)
        self.card = self.reg.task_create("faro", "Encender el faro", body="Cambiar la mecha.", topic="faro-norte")
        self.room = task_chats.start_chat(self.reg, self.card["id"], "claude")[1]["room"]

    def tearDown(self):
        self._tmp.cleanup()

    def pin_all(self) -> None:
        for part, text in PINS:
            self.assertTrue(context_packs.pin(self.data, self.card["id"], part, text))

    def db(self) -> Path:
        return next((self.data / "chat_index").glob("*.sqlite3"))


class PinTests(Board):
    def test_every_pin_becomes_a_pinned_note(self):
        self.pin_all()
        found = rooms.preview(self.data, ON, self.room, "¿queroseno o aceite?")
        self.assertIsNotNone(found)
        notes = [r for r in _rows(self.db()) if r[1] == pinned.KIND]
        self.assertEqual(sorted(r[2] for r in notes), sorted(text for _part, text in PINS))
        self.assertTrue(all(r[0].startswith(f"@card-{self.card['id'][:8]}/pinned/") for r in notes), notes)
        self.assertIn("queroseno", found["text"])
        self.assertEqual(found["items"][0]["kind"], pinned.KIND)

    def test_twice_is_the_same_and_the_pack_is_kept(self):
        self.pin_all()
        store = self.data / context_packs.STORE_NAME
        before = store.read_bytes()
        rooms.preview(self.data, ON, self.room, "mecha")
        first = _rows(self.db())
        rooms.preview(self.data, ON, self.room, "mecha")
        self.assertEqual(_rows(self.db()), first)
        self.assertEqual(store.read_bytes(), before)
        pack = context_packs.build(self.data, self.card)
        self.assertEqual(sorted(x["text"] for lines in pack["parts"].values() for x in lines if x["pinned"]),
                         sorted(text for _part, text in PINS))

    def test_pin_time_kept(self):
        self.pin_all()
        stamps = {p["text"]: p["ts"] for p in context_packs.load(self.data)["tasks"][self.card["id"]]["pins"]}
        rooms.preview(self.data, ON, self.room, "mecha")
        for _path, kind, text, _hash, ts in _rows(self.db()):
            if kind == pinned.KIND:
                self.assertAlmostEqual(float(ts), stamps[text], places=3)

    def test_a_pin_dropped_since_leaves_the_index(self):
        self.pin_all()
        rooms.preview(self.data, ON, self.room, "mecha")
        gone = next(x for x in context_packs.build(self.data, self.card)["parts"]["links"] if x["pinned"])
        self.assertTrue(context_packs.unpin(self.data, self.card["id"], gone["key"]))
        rooms.preview(self.data, ON, self.room, "mecha")
        texts = [r[2] for r in _rows(self.db()) if r[1] == pinned.KIND]
        self.assertNotIn(gone["text"], texts)
        self.assertEqual(len(texts), len(PINS) - 1)

    def test_no_pins_no_notes(self):
        rooms.preview(self.data, ON, self.room, "mecha")
        self.assertEqual([r for r in _rows(self.db()) if r[1] == pinned.KIND], [])

    def test_detail_names_the_pinned_note(self):
        self.pin_all()
        shown = using.summary(rooms.preview(self.data, ON, self.room, "queroseno"))
        row = next(i for i in shown["items"] if i["kind"] == pinned.KIND)
        self.assertEqual(row["source"], "pinned note · decisions")
        self.assertIn("pinned notes", shown["line"])

    def test_flag_off_reads_no_pin_and_writes_nothing(self):
        self.pin_all()
        before = (self.data / context_packs.STORE_NAME).read_bytes()
        self.assertIsNone(rooms.preview(self.data, {}, self.room, "mecha"))
        self.assertFalse((self.data / "chat_index").exists())
        self.assertEqual((self.data / context_packs.STORE_NAME).read_bytes(), before)
        self.assertTrue(context_packs.block(context_packs.build(self.data, self.card)).count("[pinned]") >= 3)


class RankTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.index = ix.Index(Path(self._tmp.name) / "x.sqlite3", None)
        self.task = Task(room="card-0001", title="Encender el faro", header="# Encender el faro")

    def tearDown(self):
        self.index.close()
        self._tmp.cleanup()

    def test_pinned_ranks_above_an_equal_plain_note(self):
        now = time.time()
        self.index.put("card-0001", "notes", "note", "La mecha de algodón dura toda la noche.", now)
        self.index.put("card-0001", "pinned/decisions/a", pinned.KIND, "La mecha de cáñamo dura toda la noche.", now)
        found = ContextRetriever(self.index).build(self.task, "¿qué mecha dura la noche?")
        self.assertEqual([i["kind"] for i in found["items"]][:2], [pinned.KIND, "note"])

    def test_an_old_pin_keeps_its_weight(self):
        now = time.time()
        self.index.put("card-0001", "notes", "note", "La mecha de algodón dura toda la noche.", now)
        self.index.put("card-0001", "pinned/decisions/a", pinned.KIND, "La mecha de cáñamo dura toda la noche.",
                       now - 120 * 86400)
        found = ContextRetriever(self.index).build(self.task, "¿qué mecha dura la noche?")
        self.assertEqual(found["items"][0]["kind"], pinned.KIND)


class CardFolderTests(Board):
    def test_no_folder_until_the_first_attachment(self):
        here = rooms.folder(self.data, ON, self.room, make=False)
        self.assertIsNotNone(here)
        project, folder = here
        self.assertEqual(folder, project / "tasks" / f"card-{self.card['id'][:8]}")
        rooms.preview(self.data, ON, self.room, "mecha")
        self.assertEqual(rooms.stats(self.data, ON, self.room), {"docs": 4, "chunks": 1})
        self.assertFalse(folder.exists())
        self.assertFalse((self.data / "card_rooms").exists())

        made = rooms.folder(self.data, ON, self.room)[1]
        self.assertEqual(made, folder)
        self.assertEqual(sorted(p.name for p in folder.iterdir()), ["TASK.md", "chat.md", "resources", "tools.md"])
        task = (folder / "TASK.md").read_text(encoding="utf-8")
        self.assertIn("# Encender el faro", task)
        self.assertIn("Cambiar la mecha.", task)
        self.assertEqual(list((folder / "resources").iterdir()), [])

    def test_first_attachment_is_indexed_and_rides(self):
        src = self.work / "escritorio" / "inventario.md"
        src.parent.mkdir()
        src.write_text("Tres latas de queroseno y una mecha de algodón.\n", encoding="utf-8")
        folder = rooms.folder(self.data, ON, self.room)[1]
        got = attach.attach(src, folder)
        self.assertGreater(rooms.add(self.data, ON, self.room, got.rel), 0)
        found = rooms.build(self.data, ON, self.room, "hola", None, [got.rel])
        self.assertEqual(found["items"][0]["path"], f"tasks/{folder.name}/resources/inventario.md")
        self.assertIn("latas de queroseno", found["text"])
        self.assertNotIn(str(self.work), found["text"])

    def test_task_md_follows_the_card(self):
        folder = rooms.folder(self.data, ON, self.room)[1]
        self.reg.task_edit(self.card["id"], title="Encender el faro norte")
        rooms.folder(self.data, ON, self.room)
        self.assertIn("# Encender el faro norte", (folder / "TASK.md").read_text(encoding="utf-8"))
        (folder / "tools.md").write_text("# Mis reglas\n", encoding="utf-8")
        rooms.folder(self.data, ON, self.room)
        self.assertEqual((folder / "tools.md").read_text(encoding="utf-8"), "# Mis reglas\n")

    def test_old_board_loads_unchanged(self):
        before = {p.relative_to(self.data): p.read_bytes() for p in self.data.rglob("*") if p.is_file()}
        cards = self.reg.task_list("faro")
        rooms.preview(self.data, ON, self.room, "mecha")
        rooms.stats(self.data, ON, self.room)
        after = {p.relative_to(self.data): p.read_bytes() for p in self.data.rglob("*")
                 if p.is_file() and "chat_index" not in p.parts}
        self.assertEqual(after, before)
        self.assertEqual(self.reg.task_list("faro"), cards)

    def test_symlinked_card_rooms_refused(self):
        outside = self.work / "fuera"
        outside.mkdir()
        try:
            (self.data / "card_rooms").symlink_to(outside, target_is_directory=True)
        except (OSError, NotImplementedError):
            self.skipTest("no symlinks here")
        with self.assertRaises(OSError):
            rooms.folder(self.data, ON, self.room)
        self.assertEqual(list(outside.iterdir()), [])


class HeadTests(Board):
    def test_board_card_head(self):
        head = rooms.card_head(self.data, {}, self.room)
        self.assertEqual(head, {"title": "Encender el faro", "state": "todo", "project": "faro",
                                "topic": "Faro norte", "summary": ""})
        self.reg.task_move(self.card["id"], "doing")
        self.assertEqual(rooms.card_head(self.data, {}, self.room)["state"], "doing")

    def test_not_a_task_chat(self):
        self.assertIsNone(rooms.card_head(self.data, {}, "faro-norte"))
        self.assertIsNone(rooms.card_head(self.data, {}, ""))


class VaultCardTests(unittest.TestCase):
    def test_vault_card_keeps_its_note_folder(self):
        from registry import facade, task_chats
        from topics import set_topic

        with tempfile.TemporaryDirectory() as tmp:
            data, vault = Path(tmp) / "data", Path(tmp) / "vault"
            data.mkdir()
            facade.use_vault(vault)
            self.addCleanup(facade.use_vault, None)
            set_topic(data, "faro-norte", title="Faro norte", project="faro", status="open")
            reg = facade.Registry(data)
            card = reg.task_create("faro", "Encender el faro", body="Cambiar la mecha.", topic="faro-norte")
            room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
            folder = rooms.folder(data, ON, room)[1]
            self.assertTrue(str(folder).startswith(str(vault)))
            self.assertFalse((data / "card_rooms").exists())


class FlagTests(unittest.TestCase):
    def test_card_mode_follows_the_redesign_flags(self):
        from chat_context import composer

        self.assertFalse(composer.enabled({}))
        self.assertTrue(composer.enabled({"chat": {"bubbles": True}}))
        self.assertTrue(composer.enabled({"chat": {"index": True}}))

    def test_shown_drops_the_pack_only_when_asked(self):
        from registry import facade, task_chats
        from topics import set_topic

        with tempfile.TemporaryDirectory() as tmp:
            data = Path(tmp)
            facade.use_vault(None)
            set_topic(data, "faro-norte", title="Faro norte", project="faro", status="open")
            reg = facade.Registry(data)
            card = reg.task_create("faro", "Encender el faro", topic="faro-norte")
            context_packs.pin(data, card["id"], "decisions", "Usamos queroseno")
            room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
            self.assertIn(context_packs.HEAD, task_chats.shown(data, room))
            self.assertNotIn(context_packs.HEAD, task_chats.shown(data, room, pack=False))
            self.assertIn("Encender el faro", task_chats.shown(data, room, pack=False))


class TkProbeTests(unittest.TestCase):
    def test_dark_card_and_sheet(self):
        with tempfile.TemporaryDirectory() as tmp:
            run = subprocess.run([sys.executable, str(ROOT / "tests" / "_chat_card_probe.py"), str(ROOT), tmp],
                                 capture_output=True, text=True, timeout=180)
        if run.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        self.assertIn("done", run.stdout)


if __name__ == "__main__":
    unittest.main()
