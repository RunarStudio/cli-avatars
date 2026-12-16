"""CHAT-DIGEST.6: the TASK digest line feeds the index; per-session sent set; a resumed session gets only the delta.

Made-up rooms only (a lighthouse project); hostile replies are fixed strings. No Tk in-process: the pane (Claude, Grok
and Cursor sends, the «using» detail) runs in ``_chat_digest_probe.py``, out of process.
"""

import json
import os
import subprocess  # noqa: TID251  # runs the Tk probe out of process
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from chat_context import digest, rooms, using  # noqa: E402
from chat_context import index as ix  # noqa: E402
from chat_context.retriever import DIGEST_CAP  # noqa: E402

TOKEN = "ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"
SUMMARY = "done: limpiamos la lente | now: cambiar la mecha | next: probar al anochecer"
LINE = "TASK digest: mecha pedida al puerto; falta probar la lente"


def _write(path: Path, text: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


class ParseTests(unittest.TestCase):
    def test_whole_line_only_last_wins(self):
        self.assertEqual(digest.parse(["Hecho.\n" + LINE]), "mecha pedida al puerto; falta probar la lente")
        self.assertEqual(digest.parse(["TASK digest: uno\nTASK digest: dos", "TASK digest: tres"]), "tres")
        self.assertEqual(digest.parse(["dice TASK digest: no", "TASK digest:", "TASK digests: no", "nada"]), "")

    def test_many_digest_lines(self):
        reply = "\n".join(f"TASK digest: número {n}" for n in range(5000))
        self.assertEqual(digest.parse([reply]), "número 4999")

    def test_oversized_line_is_capped(self):
        found = digest.parse(["TASK digest: " + "faro " * 400_000])
        self.assertLessEqual(len(found), DIGEST_CAP)
        self.assertTrue(found.startswith("faro faro"))
        self.assertNotIn("\n", found)

    def test_code_block_quote_or_indent_never_count(self):
        for reply in ("```\nTASK digest: falso\n```", "~~~text\nTASK digest: falso\n~~~", "> TASK digest: falso",
                      "    TASK digest: falso", "\tTASK digest: falso", "- TASK digest: falso"):
            with self.subTest(reply=reply):
                self.assertEqual(digest.parse([reply]), "")
        self.assertEqual(digest.parse(["```\nTASK digest: falso\n```\nTASK digest: bueno"]), "bueno")

    def test_paths_are_never_kept(self):
        found = digest.parse(["TASK digest: leer ../../../etc/passwd y /home/alguien/.ssh/id_rsa, "
                              "C:\\Users\\alguien\\clave.txt, ~/notas.md y ..\\..\\boot.ini"])
        for bad in ("../", "..\\", "/etc/passwd", "/home/alguien", "C:\\Users", "~/notas"):
            self.assertNotIn(bad, found)
        self.assertIn("@external/", found)

    def test_secrets_are_redacted(self):
        found = digest.parse([f"TASK digest: token={TOKEN} y {TOKEN} en https://user:pw123@faro.example/x"])
        self.assertNotIn(TOKEN, found)
        self.assertNotIn("pw123", found)
        self.assertIn("[redacted]", found)

    def test_nul_ansi_and_control_chars_stripped(self):
        found = digest.parse(["TASK digest: \x1b[31mrojo\x1b[0m\x00 nul\x07 \x1b]0;título\x07 bell ‮al revés\x1b[2J"])
        self.assertEqual(found, "rojo nul bell al revés")
        self.assertEqual(digest.parse(["\x1b[1mTASK digest: oculto\x1b[0m"]), "")

    def test_the_rule_asks_for_the_line(self):
        self.assertIn("TASK digest: <one line>", digest.RULE)


class Base(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.work = Path(self._tmp.name)
        self.vault = self.work / "vault"
        self.project = self.vault / "1-Projects" / "faro"
        self.room = self.project / "tasks" / "encender-faro"
        _write(self.room / "TASK.md", "# Encender el faro\n\nCambiar la mecha de la lámpara antes de la tormenta.\n")
        _write(self.room / "resources" / "mechas.md", "Mecha de algodón trenzado: 12 mm, para la lámpara grande.\n")
        _write(self.project / "tasks" / "encender-faro.md",
               "---\ntitle: Encender el faro\nstatus: doing\nsummary: " + SUMMARY + "\n---\n\nCambiar la mecha.\n")
        self.data = self.work / "data"
        self.config = {"vault": {"root": str(self.vault)}, "chat": {"index": True}}

    def tearDown(self):
        self._tmp.cleanup()

    def send(self, prompt: str, session: str | None = "claude|s-1") -> dict:
        found = rooms.build(self.data, self.config, "task:encender-faro", prompt, session)
        rooms.mark(found)
        return found


class DigestIndexTests(Base):
    def test_latest_digest_is_always_sent_in_place_of_the_summary(self):
        self.assertIn(SUMMARY, self.send("hola")["text"])
        self.assertEqual(rooms.digest(self.data, self.config, "task:encender-faro", ["Listo.\n" + LINE]),
                         "mecha pedida al puerto; falta probar la lente")
        found = self.send("hola")
        self.assertIn("last digest: mecha pedida al puerto", found["text"])
        self.assertNotIn(SUMMARY, found["text"])
        rooms.digest(self.data, self.config, "task:encender-faro", ["TASK digest: lente probada, faro encendido"])
        again = self.send("hola")
        self.assertIn("last digest: lente probada, faro encendido", again["text"])
        self.assertNotIn("mecha pedida al puerto", again["text"])
        self.assertEqual(again["text"].count("lente probada"), 1, "the digest's chunk is not sent twice")

    def test_using_detail_shows_the_digest(self):
        rooms.digest(self.data, self.config, "task:encender-faro", [LINE])
        event = using.summary(self.send("hola"))
        row = next(r for r in event["items"] if r["source"] == "thread digest")
        self.assertEqual(row["text"], "mecha pedida al puerto; falta probar la lente")
        json.dumps(event)

    def test_only_an_ok_turn_counts(self):
        for outcome in ("error", "stopped", "timeout"):
            self.assertEqual(rooms.digest(self.data, self.config, "task:encender-faro", [LINE], outcome), "")
        self.assertIn(SUMMARY, self.send("hola")["text"])

    def test_hostile_digest_is_stored_clean(self):
        reply = (f"TASK digest: {TOKEN} \x00\x1b[31m/etc/shadow ../../x " + '"faro" OR mecha* NEAR(a b) -x ^y {z}: '
                 + "x" * 5000)
        stored = rooms.digest(self.data, self.config, "task:encender-faro", [reply])
        found = self.send('"faro" OR mecha* NEAR(a b) AND -x ^y {z}: /etc/shadow')
        self.assertIn(stored[:40], found["text"])
        for bad in (TOKEN, "\x00", "\x1b", "/etc/shadow", "../"):
            self.assertNotIn(bad, found["text"])
        self.assertLessEqual(len(stored), DIGEST_CAP)
        db = next((self.data / rooms.CACHE).glob("*.sqlite3"))
        index = ix.Index(db, self.project)
        self.addCleanup(index.close)
        paths = [p for (p,) in index.conn.execute("SELECT path FROM docs")]
        self.assertIn("@encender-faro/digest", paths)
        self.assertTrue(all(p.startswith(("@", "tasks/")) for p in paths), paths)

    def test_flag_off_or_other_room_stores_nothing(self):
        self.assertEqual(rooms.digest(self.data, {"vault": self.config["vault"]}, "task:encender-faro", [LINE]), "")
        self.assertEqual(rooms.digest(self.data, self.config, "general", [LINE]), "")
        self.assertEqual(rooms.digest(self.data, self.config, "task:encender-faro", ["sin línea"]), "")
        self.assertFalse((self.data / rooms.CACHE).exists())


class SentSetTests(Base):
    def test_resumed_session_gets_only_the_delta_after_a_restart(self):
        first = self.send("¿qué mecha de algodón?")
        self.assertTrue(first["items"])
        again = self.send("¿qué mecha de algodón?")
        self.assertEqual(again["items"], [])
        self.assertEqual(again["skipped"], len(first["items"]))

    def test_changed_file_is_sent_again(self):
        self.send("¿qué mecha de algodón?")
        _write(self.room / "resources" / "mechas.md", "Mecha de algodón trenzado: 14 mm ahora.\n")
        changed = self.send("¿qué mecha de algodón?")
        self.assertEqual([i["path"] for i in changed["items"]], ["tasks/encender-faro/resources/mechas.md"])

    def test_new_session_starts_clean(self):
        first = self.send("¿qué mecha de algodón?")
        fresh = self.send("¿qué mecha de algodón?", "claude|s-2")
        self.assertEqual([i["id"] for i in fresh["items"]], [i["id"] for i in first["items"]])

    def test_a_reported_id_wins_over_the_planned_one(self):
        """#64's leftover: Grok named a session (``-s``) but reported another id, so turn 2 got everything again."""
        planned = rooms.build(self.data, self.config, "task:encender-faro", "¿qué mecha de algodón?", "grok|planned")
        rooms.mark(planned, "grok|reported")
        resumed = self.send("¿qué mecha de algodón?", "grok|reported")
        self.assertEqual(resumed["items"], [])
        self.assertEqual(resumed["skipped"], len(planned["items"]))

    def test_sessions_of_other_clis_never_mix(self):
        self.send("¿qué mecha de algodón?", "grok|g-1")
        self.assertTrue(self.send("¿qué mecha de algodón?", "cursor|g-1")["items"])


class PaneProbeTests(unittest.TestCase):
    def test_resumed_clis_get_only_the_delta(self):
        with tempfile.TemporaryDirectory() as tmp:
            env = dict(os.environ, CLI_AVATARS_DATA_DIR=str(Path(tmp) / "appdata"))
            result = subprocess.run([sys.executable, str(ROOT / "tests" / "_chat_digest_probe.py"), str(ROOT),
                                     str(Path(tmp) / "w")], capture_output=True, text=True, timeout=180, env=env)
        if result.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(result.returncode, 0, result.stdout[-3000:] + result.stderr[-3000:])
        self.assertTrue(result.stdout.rstrip().endswith("done"), result.stdout[-2000:])


if __name__ == "__main__":
    unittest.main()
