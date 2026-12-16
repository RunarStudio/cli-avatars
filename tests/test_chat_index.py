"""CHAT-INDEX.1: the per-project room index and ``ContextRetriever`` behind ``chat.index`` (off by default). No Tk.

Made-up rooms only (a lighthouse project). The Tk side (Settings flag, Copy context, the read-only preview) runs in
``_chat_index_probe.py``, out of process.
"""

import json
import os
import sqlite3
import subprocess  # noqa: TID251  # runs the Tk probe out of process
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from chat_context import index as ix  # noqa: E402
from chat_context import rooms  # noqa: E402
from chat_context.retriever import ContextRetriever, Session, Task, mark_sent, query_terms  # noqa: E402

TOKEN = "ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"
HEADER = "# Encender el faro\n- status: doing\n- done-when: la lámpara gira toda la noche"
DIGEST = "done: limpiamos la lente | now: cambiar la mecha | next: probar al anochecer"


def _write(path: Path, text: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


class Base(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.work = Path(self._tmp.name)
        self.project = self.work / "vault" / "1-Projects" / "faro"
        room = self.project / "tasks" / "encender-faro"
        self.room = room
        _write(room / "TASK.md", HEADER + "\n\nCambiar la mecha de la lámpara antes de la tormenta.\n")
        _write(room / "tools.md", "# Tools and rules for this room\n\n- Usa guantes con el queroseno.\n")
        _write(room / "chat.md", "# encender-faro\n\n### 10:00 · You\n\n¿Qué mecha compramos?\n\n"
                                 "### 10:02 · Claude\n\nLa mecha de algodón trenzado dura más con queroseno.\n\n")
        _write(room / "resources" / "mechas.md", "Mecha de algodón trenzado: 12 mm, para la lámpara grande.\n")
        (room / "resources" / "plano.png").write_bytes(b"\x89PNG\r\n\x1a\n" + b"\0" * 64)
        other = self.project / "tasks" / "pintar-barca"
        _write(other / "TASK.md", "# Pintar la barca\n\nBarniz marino azul, dos capas.\n")
        _write(other / "chat.md", "# pintar-barca\n\n### 09:00 · You\n\nEl barniz tarda un día en secar.\n\n")
        self.db = self.work / "data" / "chat_index" / "faro.sqlite3"

    def tearDown(self):
        self._tmp.cleanup()

    def index(self, fts=None) -> ix.Index:
        made = ix.Index(self.db, self.project, fts=fts)
        self.addCleanup(made.close)
        return made

    def task(self) -> Task:
        return Task(room="encender-faro", title="Encender el faro", header=HEADER, digest=DIGEST)

    def build(self, prompt: str, budget: int = 6000, fts=None, session=None) -> dict:
        return ContextRetriever(self.index(fts), budget=budget).build(self.task(), prompt, session)


class IndexTests(Base):
    def test_fts5_probe_and_fallback(self):
        self.assertTrue(ix.fts5_available(sqlite3.connect(":memory:")))
        for fts in (True, False):
            with self.subTest(fts=fts):
                self.db = self.work / "data" / f"faro-{fts}.sqlite3"
                found = self.build("¿qué mecha uso en la lámpara?", fts=fts)
                self.assertEqual(found["fts"], fts)
                paths = [item["path"] for item in found["items"]]
                self.assertIn("tasks/encender-faro/resources/mechas.md", paths)
                self.assertFalse(any("pintar-barca" in p for p in paths), paths)

    def test_edit_reindexes_only_that_file(self):
        made = self.index()
        first = made.sync()
        self.assertIn("tasks/encender-faro/chat.md", first)
        self.assertEqual(made.sync(), [])
        chat = self.room / "chat.md"
        with open(chat, "a", encoding="utf-8") as handle:
            handle.write("### 10:05 · You\n\nY el faro de repuesto también.\n\n")
        self.assertEqual(made.sync(), ["tasks/encender-faro/chat.md"])
        self.assertEqual(made.search(["repuesto"])[0]["path"], "tasks/encender-faro/chat.md")
        (self.room / "resources" / "mechas.md").unlink()
        self.assertEqual(made.sync(), ["tasks/encender-faro/resources/mechas.md"])
        self.assertEqual(made.search(["mm"]), [])

    def test_binary_resource_is_name_and_metadata_only(self):
        made = self.index()
        made.sync()
        hits = made.search(["plano"])
        self.assertEqual([h["kind"] for h in hits], ["file"])
        self.assertIn("plano.png", hits[0]["text"])
        self.assertNotIn("PNG", hits[0]["text"].replace("plano.png", ""))

    def test_virtual_docs_reindex_by_hash(self):
        made = self.index()
        self.assertTrue(made.put("encender-faro", "notes", "note", "Guardar la mecha vieja en el cobertizo."))
        self.assertFalse(made.put("encender-faro", "notes", "note", "Guardar la mecha vieja en el cobertizo."))
        self.assertEqual(made.search(["cobertizo"])[0]["kind"], "note")

    def test_cache_lives_where_asked_never_in_the_project(self):
        self.index().sync()
        self.assertTrue(self.db.is_file())
        self.assertEqual([p for p in self.project.rglob("*") if p.suffix.startswith(".sqlite")], [])


class RetrieverTests(Base):
    def test_golden_relevant_in_irrelevant_out(self):
        found = self.build("¿Qué mecha de algodón compramos?")
        paths = {item["path"] for item in found["items"]}
        self.assertIn("tasks/encender-faro/resources/mechas.md", paths)
        self.assertIn("tasks/encender-faro/chat.md", paths)
        self.assertNotIn("tasks/pintar-barca/TASK.md", paths)
        self.assertNotIn("Barniz", found["text"])
        self.assertIn("algodón trenzado", found["text"])

    def test_header_and_digest_always_in(self):
        found = self.build("zzz nada que ver")
        self.assertEqual([i["path"] for i in found["items"]], ["tasks/encender-faro/TASK.md"])  # the title's words
        self.assertIn(HEADER.splitlines()[0], found["text"])
        self.assertIn(DIGEST, found["text"])
        self.assertLess(found["text"].index(HEADER.splitlines()[0]), found["text"].index(DIGEST))

    def test_dedupe(self):
        same = "La lámpara necesita una mecha nueva de algodón cada mes."
        _write(self.room / "resources" / "copia-a.md", same + "\n")
        _write(self.room / "resources" / "copia-b.md", same + "\n")
        found = self.build("mecha de algodón para la lámpara")
        self.assertEqual(found["text"].count(same), 1)

    def test_budget_respected_and_configurable(self):
        for n in range(60):
            _write(self.room / "resources" / f"nota-{n:02d}.md", f"Nota {n}: la mecha número {n} y la lámpara. "
                   + "relleno " * 40 + "\n")
        for budget in (6000, 1500):
            with self.subTest(budget=budget):
                found = self.build("mecha lámpara", budget=budget)
                self.assertLessEqual(len(found["text"]), budget)
                self.assertEqual(found["chars"], len(found["text"]))
                self.assertGreater(found["dropped"], 0)
                self.assertIn(DIGEST, found["text"])
        self.assertEqual(ContextRetriever(self.index()).budget, 6000)

    def test_ranking_prefers_type_and_recency(self):
        old = time.time() - 60 * 86400
        _write(self.room / "resources" / "vieja.md", "La mecha de cera ya no sirve.\n")
        os.utime(self.room / "resources" / "vieja.md", (old, old))
        _write(self.room / "resources" / "nueva.md", "La mecha de cera sirve.\n")
        paths = [item["path"] for item in self.build("mecha cera")["items"]]
        self.assertLess(paths.index("tasks/encender-faro/resources/nueva.md"),
                        paths.index("tasks/encender-faro/resources/vieja.md"))

    def test_redacted_at_index_time(self):
        _write(self.room / "resources" / "acceso.md", f"La mecha del faro. token: {TOKEN}\n")
        found = self.build("mecha del faro")
        self.assertNotIn(TOKEN, found["text"])
        self.assertIn("[redacted]", found["text"])
        self.assertNotIn(TOKEN.encode(), self.db.read_bytes())

    def test_no_absolute_paths(self):
        found = self.build("mecha lámpara barniz faro")
        for item in found["items"]:
            self.assertFalse(Path(item["path"]).is_absolute() or ".." in Path(item["path"]).parts, item["path"])
        for text in (found["text"], self.db.read_bytes().decode("utf-8", "replace")):
            self.assertNotIn(str(self.work), text)
            self.assertNotIn(self.work.as_posix(), text)

    def test_delta_per_session_in_sidecar(self):
        sidecar = self.room / "chat.ctx.jsonl"
        session = Session(sidecar, "s-1")
        first = self.build("mecha algodón", session=session)
        self.assertTrue(first["items"])
        mark_sent(session, first["items"])
        lines = [json.loads(x) for x in sidecar.read_text(encoding="utf-8").splitlines()]
        self.assertEqual({tuple(sorted(x)) for x in lines}, {("hash", "id", "session")})
        self.assertNotIn("algodón", sidecar.read_text(encoding="utf-8"))
        again = self.build("mecha algodón", session=session)
        self.assertEqual(again["items"], [])
        self.assertIn(DIGEST, again["text"])
        with open(self.room / "resources" / "mechas.md", "a", encoding="utf-8") as handle:
            handle.write("Mecha de repuesto: algodón, 8 mm.\n")
        changed = self.build("mecha algodón", session=session)
        self.assertEqual([i["path"] for i in changed["items"]], ["tasks/encender-faro/resources/mechas.md"])
        other = self.build("mecha algodón", session=Session(sidecar, "s-2"))
        self.assertEqual(len(other["items"]), len(first["items"]))


class HostileTests(Base):
    def test_query_is_quoted_tokens_never_raw_syntax(self):
        terms = query_terms('mecha" OR NEAR(a b) * col:x ^AND -lámpara ../../etc', "Encender el faro")
        self.assertTrue(all(t.replace("_", "").isalnum() for t in terms), terms)
        self.assertIn("lámpara", terms)
        for fts in (True, False):
            self.db = self.work / "data" / f"h-{fts}.sqlite3"
            found = self.build('"mecha" NEAR(lámpara) OR * AND ^col: -x ) ( ../.. \\', fts=fts)
            self.assertIn(DIGEST, found["text"])

    def test_symlink_out_of_the_project_is_skipped(self):
        outside = _write(self.work / "fuera.md", "secreto del vecino: mecha robada\n")
        try:
            os.symlink(outside, self.room / "resources" / "enlace.md")
        except (OSError, NotImplementedError):
            self.skipTest("no symlinks here")
        found = self.build("secreto vecino robada")
        self.assertFalse(any("enlace" in i["path"] for i in found["items"]))
        self.assertNotIn("robada", found["text"])

    def test_huge_file_is_capped(self):
        _write(self.room / "resources" / "enorme.md", ("mecha enorme " * 50 + "\n\n") * 20000)
        made = self.index()
        started = time.monotonic()
        made.sync()
        self.assertLess(time.monotonic() - started, 20)
        self.assertLessEqual(made.stats()["chunks"], ix.MAX_BYTES // 200 + 50)
        self.assertLessEqual(len(self.build("mecha enorme")["text"]), 6000)

    def test_bad_room_ids_resolve_to_nothing(self):
        config = {"vault": {"root": str(self.work / "vault")}, "chat": {"index": True}}
        for room in ("task:../faro", "task:..", "task:/etc", "task:encender-faro/../../x", ""):
            self.assertIsNone(rooms.preview(self.work / "data", config, room, ""), room)


class FlagTests(Base):
    def test_off_by_default(self):
        self.assertFalse(rooms.enabled({}))
        self.assertFalse(rooms.enabled({"chat": {"index": "yes"}}))
        self.assertTrue(rooms.enabled({"chat": {"index": True}}))
        self.assertIsNone(rooms.preview(self.work / "data", {"vault": {"root": str(self.work / "vault")}},
                                        "task:encender-faro", "mecha"))
        self.assertEqual(rooms.budget({}), 6000)
        self.assertEqual(rooms.budget({"chat": {"index_budget": 2500}}), 2500)
        self.assertEqual(rooms.budget({"chat": {"index_budget": 10}}), 6000)

    def test_vault_task_room_preview(self):
        note = _write(self.project / "tasks" / "encender-faro.md",
                      "---\ntitle: Encender el faro\nstatus: doing\nsummary: " + DIGEST + "\n---\n\nCambiar la mecha.\n")
        self.assertTrue(note.is_file())
        config = {"vault": {"root": str(self.work / "vault")}, "chat": {"index": True}}
        data = self.work / "data"
        found = rooms.preview(data, config, "task:encender-faro", "¿qué mecha de algodón?")
        self.assertIn("Encender el faro", found["text"])
        self.assertIn(DIGEST, found["text"])
        self.assertIn("algodón trenzado", found["text"])
        self.assertNotIn(str(self.work), found["text"])
        self.assertEqual(list((data / "chat_index").glob("*.sqlite3")) != [], True)
        self.assertFalse((self.room / "chat.ctx.jsonl").exists())


class CardRoomTests(Base):
    def test_board_card_chat(self):
        from registry import facade, task_chats
        from topics import set_topic

        data = self.work / "data"
        set_topic(data, "faro-norte", title="Faro norte", project="faro", status="open")
        for vault in (None, self.work / "vault"):
            with self.subTest(vault=vault is not None):
                facade.use_vault(vault)
                self.addCleanup(facade.use_vault, None)
                reg = facade.Registry(data)
                card = reg.task_create("faro", "Encender el faro", body="Revisar la mecha.", topic="faro-norte")
                reg.task_note(card["id"], f"Pedimos mecha de algodón al almacén. token: {TOKEN}")
                room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
                config = {"chat": {"index": True}}
                found = rooms.preview(data, config, room, "¿llegó la mecha de algodón?")
                self.assertIn("Encender el faro", found["text"])
                self.assertIn("almacén", found["text"])
                self.assertNotIn(TOKEN, found["text"])
                in_folder = "algodón trenzado" in found["text"]
                self.assertEqual(in_folder, vault is not None, found["text"])
                self.assertIsNone(rooms.preview(data, {}, room, "mecha"))


class TkProbeTests(unittest.TestCase):
    def test_settings_flag_copy_context_and_preview(self):
        with tempfile.TemporaryDirectory() as tmp:
            run = subprocess.run([sys.executable, str(ROOT / "tests" / "_chat_index_probe.py"), str(ROOT), tmp],
                                 capture_output=True, text=True, timeout=120)
        if run.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        self.assertIn("ok preview_read_only", run.stdout)


if __name__ == "__main__":
    unittest.main()
