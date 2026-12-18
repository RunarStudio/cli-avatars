"""MVP.5: the MCP task verbs on vault tasks: take, next, link, hand over, finish, mine; the map sees their edits. No Tk."""

from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cli_avatars.app import mvp_tasks, vault_atelier  # noqa: E402
from cli_avatars_mcp import guide, task_verbs  # noqa: E402
from events import EventRejected  # noqa: E402
from vault import exchange, room_read, task_links, task_note  # noqa: E402

S1 = "11111111-aaaa-4bbb-8ccc-000000000001"
S2 = "22222222-aaaa-4bbb-8ccc-000000000002"
LENTE = "1-Projects/faro/tasks/pulir-lente.md"
MAPA = "1-Projects/faro/tasks/mapa.md"
ACEITE = "1-Projects/faro/tasks/aceite.md"
REGAR = "2-Areas/huerto/tasks/regar.md"
CAMPANA = "1-Projects/faro/campana"
BAD = ("../fuera.md", "/etc/passwd", "1-Projects/../../fuera.md", "1-Projects\\faro\\x.md", "C:/x.md", "~/x.md", "")
VERBS = ("task_take", "task_next", "task_link_session", "task_hand_over", "task_finish", "tasks_mine")


def _note(path: Path, body: str = "", **meta) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    head = ["---", *[f"{key}: {value}" for key, value in meta.items()], "---", "", f"# {meta.get('title', '')}", ""]
    path.write_text("\n".join(head) + body, encoding="utf-8")


def seed(root: Path) -> None:
    """Made-up tasks: one per turn, one taken by another session, a room folder the watcher does not stat."""
    _note(root / LENTE, "\n## Checklist de cierre\n\n- [x] Paño\n- [ ] Brillo\n", title="Pulir la lente", status="todo")
    _note(root / MAPA, title="Mapa de la costa", status="todo")
    _note(root / ACEITE, title="Subir el aceite", status="doing", taken_by="cursor:99999999")
    _note(root / REGAR, title="Regar tomates", status="todo", turn="daniel")
    (root / CAMPANA).mkdir(parents=True)
    (root / CAMPANA / "TASK.md").write_text("# Afinar la campana\n\n- status: todo\n", encoding="utf-8")


class _Vault(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        self.root = Path(tmp) / "vault"
        seed(self.root)
        env = mock.patch.dict(os.environ, {"CLI_AVATARS_DATA_DIR": str(Path(tmp) / "data")})
        env.start()
        self.addCleanup(env.stop)

    def call(self, verb: str, *args, **kw):
        out = getattr(task_verbs, verb)(*args, root=self.root, **kw)
        self.assertNotIn(str(self.root), json.dumps(out))
        self.assertNotIn(str(Path.home()), json.dumps(out))
        return out

    def task(self, rel: str):
        return room_read.room(self.root, rel)

    def rejected(self, verb: str, *args, code: str = "schema", **kw) -> None:
        with self.assertRaises(EventRejected) as caught:
            getattr(task_verbs, verb)(*args, root=self.root, **kw)
        self.assertEqual(str(caught.exception), code)


class Take(_Vault):
    def test_take_marks_the_task_and_moves_its_badge(self):
        before = mvp_tasks.bucket(self.task(MAPA))
        out = self.call("task_take", S1, MAPA)
        self.assertEqual(before, mvp_tasks.BACKLOG)
        self.assertTrue(out["ok"])
        self.assertEqual((out["task"], out["turn"], out["taken_by"]), (MAPA, "A medias", "claude:11111111"))
        found = self.task(MAPA)
        self.assertEqual((found.status, found.taken_by, mvp_tasks.bucket(found)), ("doing", "claude:11111111",
                                                                                  "a_medias"))
        self.assertEqual(task_links.get(self.root, MAPA, "claude")["session"], S1)
        self.assertEqual(mvp_tasks.who(found), "claude")  # the column shows the CLI, not the session
        self.assertIn("# Mapa de la costa", (self.root / MAPA).read_text(encoding="utf-8"))

    def test_take_of_your_turn_hands_the_turn_to_the_ai(self):
        out = self.call("task_take", S1, REGAR, "cursor")
        self.assertEqual((out["turn"], self.task(REGAR).turn), ("A medias", "cursor"))

    def test_take_of_a_room_folder_keeps_its_title(self):
        self.call("task_take", S1, CAMPANA)
        found = self.task(CAMPANA)
        self.assertEqual((found.title, found.status), ("Afinar la campana", "doing"))

    def test_take_of_a_task_another_session_holds_is_refused(self):
        was = (self.root / ACEITE).read_bytes()
        out = self.call("task_take", S1, ACEITE)
        self.assertFalse(out["ok"])
        self.assertIn("cursor:99999999", out["why"])
        self.assertEqual((self.root / ACEITE).read_bytes(), was)

    def test_bad_id_traversal_session_and_cli(self):
        self.rejected("task_take", S1, "1-Projects/faro/tasks/no-existe.md", code="missing")
        for rel in BAD:
            self.rejected("task_take", S1, rel)
        self.rejected("task_take", "dos palabras", MAPA)
        self.rejected("task_take", S1, MAPA, "bash")


class Next(_Vault):
    def test_next_picks_a_free_a_medias_before_esperando(self):
        _note(self.root / MAPA, title="Mapa de la costa", status="doing")
        before = {p: p.read_bytes() for p in self.root.rglob("*.md")}
        out = self.call("task_next", S1)
        self.assertEqual((out["task"], out["turn"]), (MAPA, "A medias"))
        self.assertEqual(before, {p: p.read_bytes() for p in self.root.rglob("*.md")})
        self.assertFalse(task_links.path(self.root).exists())

    def test_next_with_only_your_turn_left_is_none(self):
        for rel in (LENTE, MAPA, ACEITE):
            _note(self.root / rel, title="Hecha", status="done")
        shutil.rmtree(self.root / CAMPANA)
        _note(self.root / LENTE, title="Pulir la lente", status="blocked")
        out = self.call("task_next", S1)
        self.assertIsNone(out["task"])
        self.assertEqual(mvp_tasks.bucket(self.task(REGAR)), "te_toca")

    def test_next_falls_back_to_backlog_past_your_turn_closed_and_held(self):
        _note(self.root / MAPA, title="Mapa de la costa", status="done")
        out = self.call("task_next", S1)  # REGAR is «Te toca»; ACEITE is cursor's; LENTE, CAMPANA are backlog
        self.assertEqual((out["task"], out["turn"]), (CAMPANA, "Backlog"))
        self.rejected("task_next", "../x")

    def test_next_returns_your_own_taken_task(self):
        _note(self.root / LENTE, title="Pulir la lente", status="doing", taken_by="claude:11111111")
        self.assertEqual(self.call("task_next", S1)["task"], LENTE)
        self.assertEqual(self.call("task_next", S2)["task"], CAMPANA)


class Link(_Vault):
    def test_link_round_trip_and_mine(self):
        out = self.call("task_link_session", S1, LENTE, "cursor")
        self.assertTrue(out["ok"])
        mine = self.call("tasks_mine", S1)
        self.assertEqual([(t["task"], t["cli"], t["state"]) for t in mine["tasks"]], [(LENTE, "cursor", "active")])
        self.assertEqual(mine["tasks"][0]["title"], "Pulir la lente")

    def test_link_bad_id_and_traversal(self):
        self.rejected("task_link_session", S1, "2-Areas/huerto/tasks/nada.md", code="missing")
        for rel in BAD:
            self.rejected("task_link_session", S1, rel)
        self.rejected("task_link_session", S1, task_links.NAME, code="missing")

    def test_mine_shows_stale_links_and_never_crashes(self):
        task_links.put(self.root, MAPA, "claude", S1, 0.0)
        task_links.put(self.root, LENTE, "claude", S1, 10 ** 12)
        (self.root / LENTE).unlink()
        rows = {t["task"]: t for t in self.call("tasks_mine", S1)["tasks"]}
        self.assertEqual(rows[MAPA]["state"], "stale")
        self.assertEqual((rows[LENTE]["state"], rows[LENTE]["title"]), ("stale", ""))
        self.assertIn("gone", rows[LENTE]["why"])
        self.assertEqual(self.call("tasks_mine", S2)["tasks"], [])
        self.rejected("tasks_mine", "a/b")


class HandOver(_Vault):
    def test_hand_over_writes_the_exchange_and_gives_you_the_turn(self):
        self.call("task_take", S1, LENTE)
        out = self.call("task_hand_over", S1, LENTE, "Lente limpia; falta el brillo.")
        self.assertTrue(out["ok"])
        entry = exchange.entries(task_note.room_dir(self.root / LENTE), 5)[-1]
        self.assertEqual(entry["kind"], "novedades")
        self.assertIn("Lente limpia; falta el brillo.", entry["text"])
        self.assertIn("claude:11111111", entry["text"])
        found = self.task(LENTE)
        self.assertEqual((found.taken_by, mvp_tasks.bucket(found), out["turn"]), ("", "te_toca", "Te toca"))
        self.assertEqual(self.call("tasks_mine", S1)["tasks"], [])

    def test_hand_over_to_another_session_passes_the_task(self):
        self.call("task_take", S1, LENTE)
        out = self.call("task_hand_over", S1, LENTE, "Sigue tú.", S2)
        self.assertEqual((out["taken_by"], self.task(LENTE).taken_by), ("claude:22222222", "claude:22222222"))
        self.assertEqual([t["task"] for t in self.call("tasks_mine", S2)["tasks"]], [LENTE])
        self.assertEqual(self.call("tasks_mine", S1)["tasks"], [])

    def test_hand_over_refusals(self):
        self.assertFalse(self.call("task_hand_over", S1, ACEITE, "No es mía.")["ok"])
        self.rejected("task_hand_over", S1, LENTE, "")
        self.rejected("task_hand_over", S1, LENTE, "x", "dos palabras")
        self.rejected("task_hand_over", S1, "1-Projects/faro/tasks/nada.md", "x", code="missing")
        for rel in BAD:
            self.rejected("task_hand_over", S1, rel, "x")


class Finish(_Vault):
    def test_finish_with_an_open_item_says_which(self):
        self.call("task_take", S1, LENTE)
        was = (self.root / LENTE).read_bytes()
        out = self.call("task_finish", S1, LENTE)
        self.assertFalse(out["ok"])
        self.assertEqual(out["open"], ["Brillo"])
        self.assertIn("1 open", out["why"])
        self.assertEqual((self.root / LENTE).read_bytes(), was)

    def test_finish_marks_done_and_drops_the_links(self):
        self.call("task_take", S1, LENTE)
        path = self.root / LENTE
        path.write_text(path.read_text(encoding="utf-8").replace("- [ ] Brillo", "- [x] Brillo"), encoding="utf-8")
        out = self.call("task_finish", S1, LENTE)
        self.assertTrue(out["ok"])
        found = self.task(LENTE)
        self.assertEqual((found.status, found.taken_by, mvp_tasks.bucket(found)), ("done", "", mvp_tasks.CLOSED))
        self.assertIsNone(task_links.get(self.root, LENTE, "claude"))

    def test_finish_refusals(self):
        self.assertFalse(self.call("task_finish", S1, ACEITE)["ok"])
        self.rejected("task_finish", S1, "1-Projects/faro/tasks/nada.md", code="missing")
        for rel in BAD:
            self.rejected("task_finish", S1, rel)


class MapRefresh(_Vault):
    def setUp(self):
        super().setUp()
        vault_atelier.use_mvp(True)
        self.addCleanup(vault_atelier.use_mvp, False)

    def badge(self, built: dict, title: str) -> str:
        words = [r["words"] for r in built["rooms"] if r.get("words") and title in r["words"]]
        return words[0][-1] if words else ""

    def test_an_mcp_edit_shows_on_the_open_map(self):
        rooms = vault_atelier.AtelierRooms(self.root)
        self.assertEqual(self.badge(rooms.layout(0.0), "Afinar la campana"), mvp_tasks.BACKLOG)
        seen = []
        rooms.on_change = lambda: seen.append(1)
        task_verbs.task_take(S1, CAMPANA, root=self.root)  # as the MCP server, another process, would
        self.assertEqual(self.badge(rooms.layout(5.0), "Afinar la campana"), "a_medias")
        self.assertEqual(seen, [1])
        rooms.layout(10.0)
        self.assertEqual(seen, [1])


class Registered(unittest.TestCase):
    def test_the_guide_lists_the_verbs(self):
        for verb in VERBS:
            self.assertIn(verb, guide.names())

    def test_the_server_registers_the_verbs(self):
        try:
            from cli_avatars_mcp.server import build_server
        except ImportError:
            self.skipTest("mcp is not installed")
        names = {tool.name for tool in build_server()._tool_manager.list_tools()}
        self.assertTrue(set(VERBS) <= names)


if __name__ == "__main__":
    unittest.main()
