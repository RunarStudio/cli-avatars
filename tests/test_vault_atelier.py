"""VAULT.1: the Atelier's launch (Claude Sonnet, vault context on stdin, journal .md), the vault start, the boot check
rows, and without ``vault.root`` the app as before. Tk runs only in child processes."""

import json
import os
import shutil
import subprocess  # noqa: TID251  # build_checks and the Dungeon probe live in Tk modules: run them in a child
import sys
import tempfile
import time
import unittest
import unittest.mock
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))

import make_vault  # noqa: E402
from cli_avatars.app import first_run, tiers  # noqa: E402
from cli_avatars.model.room import load_room  # noqa: E402
from topics import get_topic  # noqa: E402
from vault import chatlog, context  # noqa: E402


class _Data(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self._tmp)
        self.data = Path(self._tmp) / "data"
        self.data.mkdir()
        self.root = Path(self._tmp) / "vault"
        self.config = {"vault": {"root": str(self.root)}}


class LaunchTest(_Data):
    def setUp(self):
        super().setUp()
        make_vault.make(self.root, "small", 7)

    def test_atelier_runs_the_main_tier_on_claude_sonnet_with_the_vault_context(self):
        fields = tiers.launch(self.data, self.config, tiers.ATELIER, "claude", fresh=True)
        self.assertEqual((fields["tier"], fields["model"], fields["effort"]), ("main", "sonnet", "medium"))
        self.assertTrue(fields["role"].startswith(context.HEAD))
        self.assertIn(tiers.ROLE_HEAD, fields["role"])
        self.assertEqual(Path(fields["journal"]), self.root / "Journal" / (time.strftime("%Y-%m-%d") + ".md"))
        again = tiers.launch(self.data, self.config, tiers.ATELIER, "claude", fresh=False)
        self.assertTrue(again["role"].startswith(context.HEAD))
        self.assertNotIn(tiers.ROLE_HEAD, again["role"])

    def test_vault_model_and_effort_settings_and_another_cli(self):
        config = {"vault": {"root": str(self.root), "model": "opus", "effort": "high"}}
        fields = tiers.launch(self.data, config, tiers.ATELIER, "claude", fresh=False)
        self.assertEqual((fields["model"], fields["effort"]), ("opus", "high"))
        bad = {"vault": {"root": str(self.root), "model": "--danger x", "effort": "huge"}}
        self.assertEqual(tiers.atelier_row(bad), {"cli": "claude", "model": "sonnet", "effort": "medium"})
        grok = tiers.launch(self.data, self.config, tiers.ATELIER, "grok", fresh=False)
        self.assertEqual((grok["model"], grok["effort"]), (None, None))

    def test_without_a_vault_the_atelier_topic_is_an_ordinary_room(self):
        for config in ({}, {"vault": {"root": "relative"}}):
            fields = tiers.launch(self.data, config, tiers.ATELIER, "claude", fresh=False)
            self.assertNotIn("journal", fields)
            self.assertEqual((fields["tier"], fields["role"]), ("topic", ""))

    def test_journal_keeps_the_prompt_and_the_reply_and_passes_every_line(self):
        path = self.root / "Journal" / "2031-03-15.md"
        seen = []
        request = SimpleNamespace(on_line=seen.append, journal=str(path), cli="claude", model="sonnet", tier="main")
        line = tiers.watch(request, "What is open?")
        stream = [
            json.dumps({"type": "system", "subtype": "init", "session_id": "0123abcd-4567-89ab-cdef-0123456789ab"}),
            json.dumps({"type": "assistant", "message": {"content": [{"type": "text", "text": "Two tasks."}]}}),
            json.dumps({"type": "assistant", "message": {"content": [{"type": "text", "text": "One is blocked."}]}}),
            json.dumps({"type": "result", "subtype": "success", "is_error": False}),
        ]
        for text in stream:
            line(text)
        self.assertEqual(seen, stream)
        rows = chatlog.tail(path, 5)
        self.assertEqual([(r[1], r[2]) for r in rows],
                         [("You", "What is open?"), ("Claude", "Two tasks.\n\nOne is blocked.")])

    def test_no_journal_leaves_the_line_callback_alone(self):
        on_line = [].append
        request = SimpleNamespace(on_line=on_line, cli="claude", model=None, tier="topic")
        self.assertIs(tiers.watch(request, "hi"), on_line)


class StartTest(_Data):
    def _config(self, data: dict) -> Path:
        path = Path(self._tmp) / "config.json"
        path.write_text(json.dumps(data), encoding="utf-8")
        return path

    def test_no_vault_root_does_nothing(self):
        self.assertEqual(first_run.vault_start(self.data, self._config({})), [])
        self.assertIsNone(get_topic(self.data, tiers.ATELIER))
        self.assertFalse(self.root.exists())

    def test_vault_start_creates_the_vault_and_the_atelier_with_claude_once(self):
        path = self._config(self.config)
        notes = first_run.vault_start(self.data, path)
        self.assertEqual(len(notes), 1)
        self.assertTrue((self.root / "CLAUDE.md").is_file() and (self.root / "1-Projects").is_dir())
        self.assertEqual(get_topic(self.data, tiers.ATELIER)["title"], "Atelier")
        self.assertIn("claude", load_room(self.data, tiers.ATELIER).participants)
        (self.root / "CONTEXT.md").write_text("mine\n", encoding="utf-8")
        self.assertEqual(first_run.vault_start(self.data, path), [])
        self.assertEqual((self.root / "CONTEXT.md").read_text(encoding="utf-8"), "mine\n")


class BootRowsTest(_Data):
    CODE = ("import sys; from pathlib import Path; from cli_avatars.app.bootcheck import build_checks; "
            "rows = build_checks(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), 1); "
            "print(' '.join(c.name for c in rows)); "
            "print(' '.join(c.fn()[0] for c in rows if c.name.startswith('vault_')))")

    def _rows(self, config: dict) -> list[str]:
        path = Path(self._tmp) / "config.json"
        path.write_text(json.dumps(config), encoding="utf-8")
        out = subprocess.run([sys.executable, "-c", self.CODE, str(ROOT), str(path), str(self.data)], cwd=ROOT,
                             capture_output=True, text=True, timeout=30, check=True).stdout
        return out.splitlines()

    def test_vault_rows_only_with_a_vault(self):
        from cli_avatars.app import setup_checks

        names = self._rows({})[0].split()
        self.assertEqual(len(names), 15)
        make_vault.make(self.root, "small", 7)
        names, statuses = self._rows(self.config)
        self.assertEqual(names.split()[15:], ["vault_root", "vault_notes", "vault_config"])
        self.assertEqual(statuses, "ok ok ok")
        for name in names.split()[15:]:
            self.assertNotIn("_", setup_checks.BOOT_LABELS[name])


class CastTest(unittest.TestCase):
    """The previous version's looks in the Atelier: every Claude session wears Caine, Grok the amongo crewmate."""

    def _agent(self, aid, source="claude", seen=0.0):
        return SimpleNamespace(agent_id=aid, source=source, parent_id=None, last_seen=seen, name=aid)

    def setUp(self):
        from cli_avatars.app import av_roster

        self.ar = av_roster
        self.addCleanup(av_roster.set_main, "")
        self.agents = {"c1": self._agent("c1", seen=3), "c2": self._agent("c2", seen=1),
                       "g1": self._agent("g1", "grok", seen=5), "bot:x": self._agent("bot:x", "bot")}

    def skins(self):
        return {aid: self.ar.look_for(agent, {}).skin for aid, agent in self.agents.items()}

    def test_in_the_atelier_claude_is_caine_and_grok_is_amongo(self):
        self.ar.cast(self.agents, {"vault": {"root": str(Path(tempfile.gettempdir()) / "v")}})
        self.assertEqual(self.skins(), {"c1": "caine", "c2": "caine", "g1": "amongo", "bot:x": "amongo"})
        self.assertTrue((ROOT / "Sprites" / "caine.png").is_file())
        self.assertTrue((ROOT / "Sprites" / "amongo.png").is_file())

    def test_without_a_vault_the_looks_are_as_before(self):
        self.ar.cast(self.agents, {"orchestrator": {"main": "grok"}})
        self.assertEqual(self.skins(), {"c1": "michimaru", "c2": "michimaru", "g1": "caine", "bot:x": "amongo"})

    def test_a_picked_skin_still_wins_in_the_atelier(self):
        from cli_avatars.app import inside_roster

        self.ar.cast(self.agents, {"vault": {"root": str(Path(tempfile.gettempdir()) / "v")}})
        av = SimpleNamespace(agent=self.agents["c1"], dir=1)
        with unittest.mock.patch.object(inside_roster, "fit_inside", lambda *_a: "own"):
            self.assertEqual(inside_roster.dress(av, {}, 2, {}, {"c1": "ponmi"}), ("own", None))


class DungeonProbeTest(unittest.TestCase):
    def test_atelier_only_start_and_one_send_with_a_fake_claude(self):
        with tempfile.TemporaryDirectory() as tmp:
            env = dict(os.environ, CLI_AVATARS_DATA_DIR=str(Path(tmp) / "appdata"), HOME=str(Path(tmp) / "home"))
            result = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_vault_atelier_probe.py"), str(ROOT), str(Path(tmp) / "w")],
                capture_output=True, text=True, timeout=110, env=env,
            )
        if result.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr[-3000:])
        self.assertTrue(result.stdout.rstrip().endswith("done"), result.stdout)


if __name__ == "__main__":
    unittest.main()
