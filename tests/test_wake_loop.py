"""T2767: the Wake loop back into the task panel: the handover names the MCP verbs, an AI's question puts the task in
«Te toca», your answer from the panel reaches it, Archivar closes the task, the panel reads the AI's state. No Tk."""

from __future__ import annotations

import json
import os
import re
import shutil
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cli_avatars.app import agent_live, mvp_tasks, wake_art, wake_mcp  # noqa: E402
from cli_avatars.app import wake_wire as ww  # noqa: E402
from cli_avatars_mcp import guide, task_verbs  # noqa: E402
from vault import exchange, room_read, task_links, task_note, task_state  # noqa: E402

S1 = "11111111-aaaa-4bbb-8ccc-000000000001"
S2 = "22222222-aaaa-4bbb-8ccc-000000000002"
REL = "1-Projects/faro/tasks/pulir-lente.md"
CONSOLE_ARG = re.compile(r"^[A-Za-z0-9 ._:,/-]{1,200}$")


class _Vault(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        self.root = Path(tmp) / "vault"
        self.note = self.root / REL
        self.note.parent.mkdir(parents=True)
        self.note.write_text("---\ntitle: Pulir la lente\nstatus: todo\n---\n\n# Pulir la lente\n\n- [ ] Brillo\n",
                             encoding="utf-8")
        self.room = task_note.room_dir(self.note)
        env = mock.patch.dict(os.environ, {"CLI_AVATARS_DATA_DIR": str(Path(tmp) / "data")})
        env.start()
        self.addCleanup(env.stop)

    def call(self, verb: str, *args, **kw):
        return getattr(task_verbs, verb)(*args, root=self.root, **kw)

    def task(self):
        return room_read.room(self.root, REL)


class Prompt(_Vault):
    def test_the_handover_tells_the_ai_to_use_the_task_verbs(self):
        text = ww.handover("Pulir la lente", REL, "x", [], ["nota.md"], S1, "claude")
        for word in ("task_take", "task_ask", "task_wait", "task_hand_over", "task_archive", "task_finish",
                     "Te toca", S1, REL, "cli `claude`"):
            self.assertIn(word, text)
        self.assertIn("not in this console", text)
        self.assertLess(text.index("## Work through the task panel"), text.index("## Task note"))

    def test_without_mcp_the_handover_gives_the_exchange_fallback(self):
        text = ww.handover("Pulir la lente", REL, "x", [], [], S1, "grok")
        self.assertIn("No MCP tools", text)
        self.assertIn("· novedades", text)
        self.assertIn("turn: owner", text)
        self.assertIn("../pulir-lente.md", text)

    def test_claude_gets_the_mcp_config_and_the_verbs_allowed(self):
        args = ww.args("claude", ww.NEW, None, S1, mcp=True)
        self.assertEqual(args[-3:], ["--session-id", S1, ww.PROMPT])
        self.assertEqual(args[args.index("--mcp-config") + 1], wake_mcp.NAME)
        allowed = args[args.index("--allowedTools") + 1]
        for verb in ("task_take", "task_ask", "task_wait", "task_hand_over", "task_archive", "task_finish"):
            self.assertIn(f"mcp__cli-avatars__{verb}", allowed)
        self.assertTrue(all(CONSOLE_ARG.match(a) for a in args), args)
        resume = ww.args("claude", ww.RESUME, ww.Link("claude", S1, 0.0), S1, mcp=True)
        self.assertEqual(resume[:2], ["--resume", S1])
        self.assertIn("--mcp-config", resume)
        self.assertEqual(resume[-1], ww.RESUME_PROMPT)
        self.assertTrue(all(CONSOLE_ARG.match(a) for a in resume), resume)

    def test_wake_writes_the_mcp_config_the_session_loads(self):
        calls = []
        links = ww.Links(self.root)
        out = ww.wake("claude", rel=REL, title="Pulir la lente", note=self.note, links=links, now=1000.0,
                      opener=lambda cli, a, cwd: calls.append(a), new_id=lambda: S1)
        self.assertEqual(out.action, ww.NEW)
        config = json.loads((self.room / wake_mcp.NAME).read_text(encoding="utf-8"))
        server = config["mcpServers"]["cli-avatars"]
        self.assertEqual(server["args"], ["-m", "cli_avatars_mcp"])
        self.assertEqual(server["env"]["PYTHONPATH"], str(ROOT))
        self.assertIn("--mcp-config", calls[0])

    def test_a_frozen_app_writes_no_config_and_keeps_the_fallback(self):
        with mock.patch.object(sys, "frozen", True, create=True):
            self.assertFalse(wake_mcp.write(self.room))
        self.assertNotIn("--mcp-config", ww.args("claude", ww.NEW, None, S1, mcp=False))


class AskAndAnswer(_Vault):
    def test_a_question_puts_the_task_in_te_toca_and_keeps_the_session(self):
        self.call("task_take", S1, REL)
        out = self.call("task_ask", S1, REL, "¿Archivo la tarea?")
        self.assertTrue(out["ok"])
        self.assertEqual((out["turn"], mvp_tasks.bucket(self.task())), ("Te toca", "te_toca"))
        self.assertIsNotNone(task_links.get(self.root, REL, "claude"))
        last = exchange.entries(self.room, 1)[-1]
        self.assertEqual(last["kind"], "novedades")
        self.assertIn("¿Archivo la tarea?", last["text"])
        self.assertEqual(self.call("task_answer", S1, REL)["answer"], None)

    def test_your_answer_from_the_panel_reaches_the_waiting_ai(self):
        self.call("task_take", S1, REL)
        self.call("task_ask", S1, REL, "¿Archivo la tarea?")
        task_state.answer(self.root, REL, self.room, "Sí, archívala.")
        self.assertEqual(mvp_tasks.bucket(self.task()), "a_medias")
        self.assertEqual(self.task().turn, "claude")
        got = self.call("task_answer", S1, REL)
        self.assertEqual(got["answer"], "Sí, archívala.")

    def test_a_question_from_another_session_is_refused(self):
        self.call("task_take", S1, REL)
        self.assertFalse(self.call("task_ask", S2, REL, "¿Y yo?")["ok"])


class Archive(_Vault):
    def test_the_ai_archives_when_asked(self):
        self.call("task_take", S1, REL)
        out = self.call("task_archive", S1, REL)
        self.assertTrue(out["ok"])
        found = self.task()
        self.assertEqual((found.status, found.taken_by, mvp_tasks.bucket(found)), ("archived", "", mvp_tasks.CLOSED))
        self.assertIsNone(task_links.get(self.root, REL, "claude"))
        self.assertIn("Archivada", exchange.entries(self.room, 1)[-1]["text"])

    def test_the_panel_archives_like_the_verb(self):
        self.call("task_take", S1, REL)
        task_state.archive(self.root, REL)
        found = self.task()
        self.assertEqual((found.status, mvp_tasks.bucket(found)), ("archived", mvp_tasks.CLOSED))
        self.assertEqual(task_links.load(self.root), [])
        self.assertIn("Archivada", exchange.entries(self.room, 1)[-1]["text"])

    def test_another_sessions_task_is_not_archived(self):
        self.call("task_take", S1, REL)
        self.assertFalse(self.call("task_archive", S2, REL)["ok"])

    def test_the_guide_lists_the_new_verbs(self):
        for verb in ("task_ask", "task_wait", "task_archive"):
            self.assertIn(verb, guide.names())


class Live(_Vault):
    def live(self, now: float | None = None):
        return agent_live.read(self.root, REL, self.room, time.time() if now is None else now)

    def test_nothing_linked_says_nothing(self):
        self.assertIsNone(self.live())

    def test_a_taken_task_is_working(self):
        self.call("task_take", S1, REL)
        live = self.live()
        self.assertEqual((live.who, live.state), ("Claude", agent_live.WORKING))
        self.assertIsNotNone(live.at)

    def test_a_question_waits_for_you_and_shows_its_text(self):
        self.call("task_take", S1, REL)
        self.call("task_ask", S1, REL, "¿Archivo la tarea?")
        live = self.live()
        self.assertEqual((live.who, live.state, live.text), ("Claude", agent_live.ASKING, "¿Archivo la tarea?"))

    def test_a_hand_over_shows_its_summary(self):
        self.call("task_take", S1, REL)
        self.call("task_hand_over", S1, REL, "Lente pulida.")
        live = self.live()
        self.assertEqual((live.state, live.text), (agent_live.ASKING, "Lente pulida."))

    def test_archived_and_changed_files(self):
        self.room.mkdir(parents=True, exist_ok=True)
        (self.room / ww.HANDOVER).write_text("h", encoding="utf-8")
        past = time.time() - 60
        os.utime(self.room / ww.HANDOVER, (past, past))
        (self.room / "resources").mkdir()
        (self.room / "resources" / "medidas.md").write_text("m", encoding="utf-8")
        self.call("task_take", S1, REL)
        self.call("task_archive", S1, REL)
        live = self.live()
        self.assertEqual((live.state, live.kind, live.text), (agent_live.DONE, "Archivada", ""))
        self.assertEqual(live.changed, ["resources/medidas.md"])

    def test_the_exchange_fallback_counts_too(self):
        self.room.mkdir(parents=True, exist_ok=True)
        exchange.add(self.room, "novedades", "¿Archivo la tarea?")
        self.note.write_text(self.note.read_text(encoding="utf-8").replace("status: todo", "status: todo\nturn: owner"),
                             encoding="utf-8")
        live = self.live()
        self.assertEqual((live.state, live.text), (agent_live.ASKING, "¿Archivo la tarea?"))
        self.assertEqual(mvp_tasks.bucket(self.task()), "te_toca")


class RowSize(unittest.TestCase):
    def test_the_wake_cells_are_ten_percent_smaller_than_t2716(self):
        cell = wake_art.row_cell(wake_art.frame("idle", 0))
        self.assertEqual(cell.size, (round(wake_art.W * 0.9), round(wake_art.H * 0.9)))
        self.assertEqual(wake_art.row_box()[1], cell.height)


if __name__ == "__main__":
    unittest.main()
