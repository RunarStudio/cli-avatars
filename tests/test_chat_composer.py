"""CHAT-COMPOSER.3: the multiline composer's keys, the send path's context (sidecar delta) and the «using» line's
data. No Tk.

Made-up rooms only (a lighthouse project). The Tk side (typing, Enter vs Shift+Enter, the using line opening) runs in
``_chat_composer_probe.py``, out of process.
"""

import json
import subprocess  # noqa: TID251  # runs the Tk probe out of process
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from chat_context import composer, rooms, using  # noqa: E402
from chat_context import index as ix  # noqa: E402
from chat_context.retriever import ContextRetriever, Task  # noqa: E402
from chat_context.view_model import ChatViewModel  # noqa: E402

TOKEN = "ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"
DIGEST = "done: limpiamos la lente | now: cambiar la mecha | next: probar al anochecer"
SHIFT, CONTROL = 0x0001, 0x0004


def _write(path: Path, text: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


class KeyTests(unittest.TestCase):
    def test_enter_sends_shift_enter_breaks_the_line(self):
        for key in ("Return", "KP_Enter"):
            self.assertEqual(composer.action(key, 0, multiline=True), "send")
            self.assertEqual(composer.action(key, SHIFT, multiline=True), "newline")
            self.assertEqual(composer.action(key, CONTROL, multiline=True), "send")

    def test_only_enter_sends(self):
        for key in ("a", "space", "Tab", "BackSpace", "Shift_L", "Up", "v"):
            for state in (0, SHIFT, CONTROL):
                self.assertIsNone(composer.action(key, state, multiline=True), (key, state))
                self.assertIsNone(composer.action(key, state, multiline=False), (key, state))

    def test_flag_off_keeps_the_one_line_entry(self):
        self.assertEqual(composer.action("Return", SHIFT, multiline=False), "send")
        self.assertFalse(composer.enabled({}))
        self.assertFalse(composer.enabled({"chat": {"index": "yes"}}))
        self.assertTrue(composer.enabled({"chat": {"index": True}}))
        self.assertTrue(composer.enabled({"chat": {"bubbles": True}}))

    def test_height_grows_with_lines_and_stops(self):
        self.assertEqual(composer.rows("", True), composer.MIN_ROWS)
        self.assertEqual(composer.rows("uno\ndos\ntres", True), 3)
        self.assertEqual(composer.rows("\n" * 40, True), composer.MAX_ROWS)
        self.assertEqual(composer.rows("uno\ndos", False), 1)


class Base(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.work = Path(self._tmp.name)
        self.vault = self.work / "vault"
        self.project = self.vault / "1-Projects" / "faro"
        self.room = self.project / "tasks" / "encender-faro"
        _write(self.room / "TASK.md", "# Encender el faro\n\nCambiar la mecha de la lámpara antes de la tormenta.\n")
        _write(self.room / "chat.md", "# encender-faro\n\n### 10:00 · You\n\n¿Qué mecha compramos?\n\n"
                                      "### 10:02 · Claude\n\nLa mecha de algodón trenzado dura más con queroseno.\n\n")
        _write(self.room / "resources" / "mechas.md", "Mecha de algodón trenzado: 12 mm, para la lámpara grande.\n")
        _write(self.project / "tasks" / "pintar-barca" / "TASK.md", "# Pintar la barca\n\nBarniz marino azul.\n")
        _write(self.project / "tasks" / "encender-faro.md",
               "---\ntitle: Encender el faro\nstatus: doing\nsummary: " + DIGEST + "\n---\n\nCambiar la mecha.\n")
        self.data = self.work / "data"
        self.config = {"vault": {"root": str(self.vault)}, "chat": {"index": True}}

    def tearDown(self):
        self._tmp.cleanup()

    def send(self, prompt: str, session: str = "claude|s-1") -> dict:
        found = rooms.build(self.data, self.config, "task:encender-faro", prompt, session)
        rooms.mark(found)
        return found


class SendPathTests(Base):
    def test_sidecar_holds_ids_and_hashes_never_content(self):
        found = self.send("¿qué mecha de algodón?")
        self.assertIn("algodón trenzado", found["text"])
        sidecars = list((self.data / rooms.CACHE).glob("*.chat.ctx.jsonl"))
        self.assertEqual(len(sidecars), 1, sidecars)
        raw = sidecars[0].read_text(encoding="utf-8")
        rows = [json.loads(line) for line in raw.splitlines()]
        self.assertEqual(len(rows), len(found["items"]))
        self.assertTrue(all(set(row) == {"session", "id", "hash"} for row in rows), rows)
        for word in ("algodón", "trenzado", "queroseno", "Encender", "lámpara", str(self.work), self.work.as_posix()):
            self.assertNotIn(word, raw)
        self.assertFalse(list(self.vault.rglob("*.jsonl")), "the sidecar never goes in the vault")

    def test_second_send_carries_only_the_delta(self):
        first = self.send("¿qué mecha de algodón?")
        self.assertTrue(first["items"])
        again = self.send("¿qué mecha de algodón?")
        self.assertEqual(again["items"], [])
        self.assertEqual(again["skipped"], len(first["items"]))
        self.assertIn(DIGEST, again["text"])
        with open(self.room / "resources" / "mechas.md", "a", encoding="utf-8") as handle:
            handle.write("Mecha de repuesto: algodón, 8 mm.\n")
        changed = self.send("¿qué mecha de algodón?")
        self.assertEqual([i["path"] for i in changed["items"]], ["tasks/encender-faro/resources/mechas.md"])
        fresh = self.send("¿qué mecha de algodón?", session="claude|s-2")
        self.assertEqual(len(fresh["items"]), len(first["items"]))

    def test_a_copy_of_a_sent_piece_is_not_sent_later(self):
        same = "Pedimos mecha de algodón trenzado al almacén del puerto."
        _write(self.room / "resources" / "pedido-a.md", same + "\n")
        _write(self.room / "resources" / "pedido-b.md", same + "\n")
        self.assertEqual(self.send("¿llegó la mecha del almacén?")["text"].count(same), 1)
        self.assertNotIn(same, self.send("¿llegó la mecha del almacén?")["text"])

    def test_no_session_marks_nothing(self):
        found = rooms.build(self.data, self.config, "task:encender-faro", "mecha", None)
        rooms.mark(found)
        self.assertIsNone(found["session"])
        self.assertFalse(list((self.data / rooms.CACHE).glob("*.jsonl")))

    def test_flag_off_or_other_room_is_none(self):
        self.assertIsNone(rooms.build(self.data, {"vault": self.config["vault"]}, "task:encender-faro", "m", "s"))
        self.assertIsNone(rooms.build(self.data, self.config, "general", "mecha", "s"))
        rooms.mark(None)


class UsingTests(Base):
    def test_line_and_detail_source_terms_size(self):
        found = self.send("¿qué mecha de algodón?")
        event = ChatViewModel({}, {}).using(found)
        self.assertEqual(event["type"], "using_changed")
        json.dumps(event)
        line = event["line"]
        self.assertEqual(line[0], "TASK.md")
        self.assertIn("thread digest", line)
        self.assertIn("mechas.md", line)
        self.assertTrue(any(label.endswith(("earlier message", "earlier messages")) for label in line), line)
        rows = {row["source"]: row for row in event["items"]}
        self.assertEqual(rows["resources/mechas.md"]["terms"], ["mecha", "algodón"])
        self.assertEqual(rows["resources/mechas.md"]["chars"], len("Mecha de algodón trenzado: 12 mm, para la "
                                                                  "lámpara grande."))
        self.assertEqual(rows["task header"]["kind"], "task")
        self.assertEqual(rows["thread digest"]["chars"], len(DIGEST))
        self.assertEqual(event["chars"], found["chars"])
        self.assertEqual(event["budget"], 6000)
        for row in event["items"]:
            self.assertFalse(Path(row["source"]).is_absolute(), row)
            self.assertEqual(set(row) - {"text"}, {"source", "label", "kind", "terms", "chars"})

    def test_delta_line_says_nothing_new(self):
        self.send("¿qué mecha de algodón?")
        event = ChatViewModel({}, {}).using(self.send("¿qué mecha de algodón?"))
        self.assertEqual(event["line"][:2], ["TASK.md", "thread digest"])
        self.assertIn("already sent", event["line"][-1])

    def test_detail_is_redacted(self):
        found = {"items": [{"path": f"tasks/x/resources/{TOKEN}.md", "kind": "resource", "terms": [TOKEN],
                            "chars": 10}], "fixed": [], "chars": 10, "budget": 6000, "skipped": 0, "fts": True}
        dumped = json.dumps(using.summary(found))
        self.assertNotIn(TOKEN, dumped)


class RankingTests(unittest.TestCase):
    def test_title_named_file_never_outranks_a_relevant_note(self):
        """#61's quirk: a file full of the task title's words beat the note the message was about."""
        for fts in (True, False):
            with self.subTest(fts=fts), tempfile.TemporaryDirectory() as tmp:
                project = Path(tmp) / "faro"
                room = project / "tasks" / "encender-faro"
                _write(room / "TASK.md", "# Encender el faro\n\nObjetivo del mes.\n")
                _write(room / "resources" / "encender-faro.md",
                       "Encender el faro: guía para encender el faro del cabo, faro faro. Lleva mecha.\n")
                index = ix.Index(Path(tmp) / "db.sqlite3", project, fts=fts)
                self.addCleanup(index.close)
                index.put("encender-faro", "notes", "note", "La tormenta llega el jueves: usa la mecha de cera.")
                found = ContextRetriever(index).build(Task("encender-faro", "Encender el faro", "# Encender el faro"),
                                                      "¿qué mecha usamos con la tormenta?")
                paths = [item["path"] for item in found["items"]]
                self.assertEqual(paths[0], "@encender-faro/notes", found["items"])
                self.assertIn("tasks/encender-faro/resources/encender-faro.md", paths)

    def test_items_carry_their_matched_terms(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp) / "faro"
            _write(project / "tasks" / "encender-faro" / "resources" / "mechas.md", "Mecha de algodón, 12 mm.\n")
            index = ix.Index(Path(tmp) / "db.sqlite3", project)
            self.addCleanup(index.close)
            found = ContextRetriever(index).build(Task("encender-faro", "Encender el faro", "# h"),
                                                  "¿mecha o algodón?")
            self.assertEqual(found["items"][0]["terms"], ["mecha", "algodón"])


class TkProbeTests(unittest.TestCase):
    def test_composer_send_and_using_line(self):
        with tempfile.TemporaryDirectory() as tmp:
            run = subprocess.run([sys.executable, str(ROOT / "tests" / "_chat_composer_probe.py"), str(ROOT), tmp],
                                 capture_output=True, text=True, timeout=120)
        if run.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        self.assertIn("done", run.stdout)


if __name__ == "__main__":
    unittest.main()
