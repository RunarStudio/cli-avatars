"""MCP-ADMIN.1: admin tools on a made-up vault (tools/make_vault.py), the guide, install for any client. No Tk."""

from __future__ import annotations

import ast
import asyncio
import json
import sys
import tempfile
import time
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO))
sys.path.insert(0, str(REPO / "tools"))

import make_vault  # noqa: E402
from cli_avatars_mcp import admin, guide  # noqa: E402
from cli_avatars_mcp.install import run_config  # noqa: E402
from events import EventRejected  # noqa: E402
from registry import facade  # noqa: E402
from vault import layout  # noqa: E402
from vault import log as vlog  # noqa: E402


def _server_tools() -> dict[str, str]:
    """Tool name -> docstring of every ``@mcp.tool`` in server.py, read without the MCP SDK."""
    tree = ast.parse((REPO / "cli_avatars_mcp" / "server.py").read_text(encoding="utf-8"))
    out = {}
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and any(
                isinstance(d, ast.Call) and getattr(d.func, "attr", "") == "tool" for d in node.decorator_list):
            out[node.name] = ast.get_docstring(node) or ""
    return out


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
        self.config.write_text(json.dumps({"vault": {"root": str(self.root)}, "web": {"token": "keep-me"}}),
                               encoding="utf-8")
        self.kw = {"config_path": self.config, "directory": self.data}
        self.addCleanup(facade.use_vault, None)
        self.project = sorted(p.name for p in (self.root / layout.PROJECTS).iterdir())[0]


class TaskToolsTest(_Vault):
    def test_create_move_comment_close_on_the_vault_board(self):
        card = admin.task_create(self.project, "Oil the lantern", body="Made-up.", **self.kw)
        note = self.root / layout.PROJECTS / self.project / "tasks" / "oil-the-lantern.md"
        self.assertTrue(note.is_file())
        moved = admin.task_move(card["id"], "doing", **self.kw)
        self.assertEqual(moved["column"], "doing")
        self.assertIn("status: doing", note.read_text(encoding="utf-8"))
        admin.task_comment(card["id"], "half done", **self.kw)
        self.assertIn("half done", note.with_name("oil-the-lantern.chat.md").read_text(encoding="utf-8"))
        admin.task_close(card["id"], **self.kw)
        self.assertTrue(note.is_file())
        ids = [c["id"] for c in facade.Registry(self.data).task_list(self.project)]
        self.assertNotIn(card["id"], ids)

    def test_done_stays_the_users_click(self):
        card = admin.task_create(self.project, "Sort the shelf", **self.kw)
        with self.assertRaises(EventRejected):
            admin.task_move(card["id"], "done", **self.kw)

    def test_a_project_outside_the_vault_is_refused(self):
        for project in ("../outside", "/abs", "a/b"):
            with self.subTest(project=project), self.assertRaises(EventRejected):
                admin.task_create(project, "Escape", **self.kw)
        self.assertFalse((self.root.parent / "outside").exists())

    def test_without_a_vault_the_tools_say_missing(self):
        self.config.write_text("{}", encoding="utf-8")
        with self.assertRaises(EventRejected):
            admin.task_create(self.project, "No vault", **self.kw)


class RoomToolsTest(_Vault):
    def test_room_list_new_close_and_undo_through_the_orders(self):
        rows = admin.room_list(**self.kw)
        self.assertTrue(rows and all(not Path(r["note"]).is_absolute() for r in rows))
        made = admin.room_new("Paint the fence", self.project, **self.kw)
        self.assertTrue(made["applied"], made)
        note = self.root / layout.PROJECTS / self.project / "tasks" / "paint-the-fence.md"
        self.assertIn("status: doing", note.read_text(encoding="utf-8"))
        self.assertIn("paint-the-fence.md", [Path(r["note"]).name for r in admin.room_list(status="doing", **self.kw)])
        self.assertTrue(admin.room_close("paint-the-fence", **self.kw)["applied"])
        self.assertFalse(note.exists())
        self.assertTrue((self.root / layout.ARCHIVE / self.project / "tasks" / "paint-the-fence.md").is_file())
        line = [r for r in vlog.month(self.root) if r["verb"] == "order.apply"]
        self.assertEqual(len(line), 2)

    def test_avatar_add_and_undo_moves_to_the_archive(self):
        added = admin.avatar_add("Mira", "ponmi", self.project, **self.kw)
        self.assertTrue(added["applied"], added)
        card = self.root / layout.RESOURCES / "People" / "mira.md"
        self.assertTrue(card.is_file())
        self.assertTrue(admin.order_undo(**self.kw)["applied"])
        self.assertFalse(card.exists())
        self.assertFalse(admin.avatar_add("Nox", "no-such-skin", **self.kw)["applied"])

    def test_five_orders_an_hour_like_the_app(self):
        for n in range(5):
            self.assertTrue(admin.room_new(f"Task {n}", self.project, **self.kw)["applied"])
        late = admin.room_new("Task 6", self.project, **self.kw)
        self.assertFalse(late["applied"])
        self.assertIn("5 an hour", late["line"])

    def test_an_argument_cannot_smuggle_a_second_order(self):
        for title in ("ok\nROOM close x", "a | b", "ok\rUNDO", "ok\u2028UNDO"):
            with self.subTest(title=title), self.assertRaises(EventRejected):
                admin.room_new(title, self.project, **self.kw)

    def test_room_close_outside_the_vault_finds_nothing(self):
        self.assertFalse(admin.room_close("../../etc/passwd", **self.kw)["applied"])


class SettingsTest(_Vault):
    def test_get_shows_only_the_allow_list(self):
        got = admin.settings_get(**self.kw)
        self.assertEqual(set(got), set(admin.SETTINGS) | {"vault.root", "autostart"})
        self.assertNotIn("keep-me", json.dumps(got))

    def test_set_writes_config_and_keeps_the_rest(self):
        out = admin.settings_set("memory.job.every", "12h", **self.kw)
        self.assertTrue(out["restart"])
        saved = json.loads(self.config.read_text(encoding="utf-8"))
        self.assertEqual(saved["memory"]["job"]["every"], "12h")
        self.assertEqual(saved["web"]["token"], "keep-me")
        admin.settings_set("vault.grok", True, **self.kw)
        admin.settings_set("brain.commands", ["git", "rg"], **self.kw)
        admin.settings_set("memory.job.every", None, **self.kw)
        saved = json.loads(self.config.read_text(encoding="utf-8"))
        self.assertNotIn("every", saved["memory"]["job"])
        self.assertIs(saved["vault"]["grok"], True)
        self.assertEqual(saved["brain"]["commands"], ["git", "rg"])

    def test_unknown_keys_are_refused(self):
        before = self.config.read_bytes()
        for key in ("vault.root", "web.token", "memory", "", "brain.root.x"):
            with self.subTest(key=key), self.assertRaises(EventRejected):
                admin.settings_set(key, "x", **self.kw)
        self.assertEqual(self.config.read_bytes(), before)

    def test_bad_values_are_refused(self):
        before = self.config.read_bytes()
        for key, value in (("memory.job.every", "1s"), ("rituals.morning", 5), ("brain.commands", ["rm -rf"]),
                           ("vault.grok", "yes"), ("log.keep_days", 0), ("brain.root", "relative/path"),
                           ("brain.root", str(Path.home())), ("brain.root", str(self.root / "missing"))):
            with self.subTest(key=key, value=value), self.assertRaises(EventRejected):
                admin.settings_set(key, value, **self.kw)
        self.assertEqual(self.config.read_bytes(), before)

    def test_brain_root_takes_an_existing_folder(self):
        admin.settings_set("brain.root", str(self.root), **self.kw)
        self.assertEqual(admin.settings_get(**self.kw)["brain.root"], str(self.root))


class JobsLogTest(_Vault):
    def test_jobs_list_and_run_now_writes_one_log_line(self):
        names = {row["name"] for row in admin.jobs_list(**self.kw)}
        self.assertEqual(names, {"memory", "morning", "weekly", "archive"})
        ran = admin.job_run("morning", **self.kw)
        self.assertTrue(ran["ok"], ran)
        day = time.strftime("%Y-%m-%d")
        self.assertTrue((self.root / layout.JOURNAL / f"{day}.morning.md").is_file())
        rows = admin.log_read(**self.kw)
        self.assertEqual(rows[0]["verb"], "job.run")
        self.assertEqual(rows[0]["who"], "job:morning")

    def test_unknown_job_and_not_keeper_are_refused(self):
        with self.assertRaises(EventRejected):
            admin.job_run("rm", **self.kw)
        config = json.loads(self.config.read_text(encoding="utf-8"))
        config["memory"] = {"job": {"keeper": False}}
        self.config.write_text(json.dumps(config), encoding="utf-8")
        with self.assertRaises(EventRejected):
            admin.job_run("memory", **self.kw)

    def test_log_month_must_be_a_month(self):
        for month in ("../x", "2031-3", "2031-03.other"):
            with self.subTest(month=month), self.assertRaises(EventRejected):
                admin.log_read(month, **self.kw)


class BootTest(_Vault):
    def test_bootcheck_runs_the_apps_checks_in_process_and_writes_no_history(self):
        out = admin.bootcheck_run(**self.kw)
        rows = {row["name"]: row["status"] for row in out["rows"]}
        for name in ("config", "app_data", "vault_root", "vault_notes", "vault_log"):
            self.assertIn(name, rows)
        self.assertEqual(rows["vault_root"], "ok")
        self.assertNotIn("dungeon_window", rows)
        self.assertIsNone(out["last_full"])
        self.assertFalse((self.data / "bootcheck_history.jsonl").exists())


class StatusTest(unittest.TestCase):
    def test_status_when_the_app_is_not_running(self):
        out = admin.app_status(ask=lambda directory, port, verb: None, directory=Path(tempfile.gettempdir()))
        self.assertEqual(out, {"running": False})

    def test_status_passes_the_apps_reply(self):
        reply = {"ok": True, "why": "", "running": True, "pid": 7}
        out = admin.app_status(ask=lambda directory, port, verb: reply if verb == "status" else None,
                               directory=Path(tempfile.gettempdir()))
        self.assertEqual(out["pid"], 7)


class GuideTest(unittest.TestCase):
    def test_guide_lists_every_tool_and_no_other(self):
        tools = _server_tools()
        self.assertEqual(set(guide.names()), set(tools))
        text = guide.render({name: doc.splitlines()[0] for name, doc in tools.items()})
        for name in tools:
            self.assertIn(f"`{name}`", text)

    def test_steps_name_only_real_tools(self):
        tools = set(_server_tools())
        for name in guide.mentioned():
            self.assertIn(name, tools)

    def test_instructions_point_at_the_guide_and_stay_short(self):
        self.assertIn(guide.URI, guide.INSTRUCTIONS)
        self.assertLess(len(guide.INSTRUCTIONS), 1500)


def _fastmcp_available() -> bool:
    try:
        from mcp.server.fastmcp import FastMCP  # noqa: F401
    except ImportError:
        return False
    return True


@unittest.skipUnless(_fastmcp_available(), "mcp package not installed")
class ServerGuideTest(unittest.TestCase):
    def test_server_tools_match_the_guide_and_the_guide_resource_reads(self):
        from cli_avatars_mcp.server import build_server

        server = build_server()
        listed = {tool.name for tool in asyncio.run(server.list_tools())}
        self.assertEqual(listed, set(guide.names()))
        body = asyncio.run(server.read_resource(guide.URI))
        text = "".join(part.content for part in body)
        self.assertIn("`room_new`", text)
        prompts = {p.name for p in asyncio.run(server.list_prompts())}
        self.assertIn("admin_guide", prompts)
        self.assertIn(guide.URI, server.instructions)


class InstallGenericTest(unittest.TestCase):
    def test_dry_run_prints_a_generic_mcp_servers_block_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as temp:
            claude, grok = Path(temp) / "claude.json", Path(temp) / "grok.toml"
            text = run_config("install", apply=False, claude_path=claude, grok_path=grok)
            self.assertFalse(claude.exists() or grok.exists())
        start = text.index("Any other MCP client")
        block = json.loads(text[text.index("{", start):text.index("\n}\n", start) + 2])
        self.assertEqual(block["mcpServers"]["cli-avatars"]["args"], ["-m", "cli_avatars_mcp"])


if __name__ == "__main__":
    unittest.main()
