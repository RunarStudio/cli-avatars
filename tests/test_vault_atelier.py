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


class BrainTest(_Data):
    """SECOND-BRAIN.1: ``brain.root`` is the Atelier's folder; the vault stays the context source and the journal."""

    def setUp(self):
        super().setUp()
        self.brain = Path(self._tmp) / "brain"
        self.root = self.brain / "Tablero"
        make_vault.make(self.root, "small", 7)
        for name in ("Notas", "Codigo", ".git"):
            (self.brain / name).mkdir()
        (self.brain / "suelto.txt").write_text("x", encoding="utf-8")
        self.config = {"vault": {"root": str(self.root)}, "brain": {"root": str(self.brain)}}

    def test_brain_root_is_the_atelier_folder(self):
        self.assertEqual(tiers.atelier_dir(self.config), self.brain)

    def test_without_brain_root_the_vault_is_the_folder(self):
        self.assertEqual(tiers.atelier_dir({"vault": {"root": str(self.root)}}), self.root)

    def test_brain_missing_or_a_file_falls_back_to_the_vault(self):
        for raw in (str(self.brain / "gone"), str(self.brain / "suelto.txt"), "relative"):
            self.assertEqual(tiers.atelier_dir({**self.config, "brain": {"root": raw}}), self.root, raw)

    def test_vault_outside_the_brain_works(self):
        outside = Path(self._tmp) / "elsewhere"
        make_vault.make(outside, "small", 7)
        config = {**self.config, "vault": {"root": str(outside)}}
        self.assertEqual(tiers.atelier_dir(config), self.brain)
        fields = tiers.launch(self.data, config, tiers.ATELIER, "claude", fresh=False)
        self.assertIn("Notas", fields["role"])
        self.assertTrue(str(fields["journal"]).startswith(str(outside)))

    def test_context_is_the_vault_plus_the_brain_top_folders_inside_the_cap(self):
        fields = tiers.launch(self.data, self.config, tiers.ATELIER, "claude", fresh=False)
        role = fields["role"]
        self.assertTrue(role.startswith(context.HEAD))
        self.assertIn("This vault", role)
        block = role[role.index("brain folders"):role.index(context.END)]
        for name in ("Codigo", "Notas", "Tablero"):
            self.assertIn(name, block)
        self.assertNotIn("suelto", block)
        self.assertNotIn(".git", block)
        self.assertTrue(str(fields["journal"]).startswith(str(self.root)))
        for i in range(400):
            (self.brain / f"carpeta-{i:03d}-con-un-nombre-largo").mkdir()
        self.assertLessEqual(len(context.build(self.root, brain=self.brain)), context.CAP + 1)

    def test_no_brain_no_brain_map(self):
        self.assertNotIn("brain folders", context.build(self.root))


class CommandsTest(_Data):
    """SECOND-BRAIN.1: ``brain.commands`` lets the Atelier's Claude run those command prefixes (Bash), nothing else."""

    def setUp(self):
        super().setUp()
        self.brain = Path(self._tmp) / "brain"
        self.root = self.brain / "Tablero"
        make_vault.make(self.root, "small", 7)

    def _launch(self, commands, cli="claude") -> list:
        config = {**self.config, "brain": {"root": str(self.brain), "commands": commands}}
        return tiers.launch(self.data, config, tiers.ATELIER, cli, fresh=False)["commands"]

    def test_true_gives_the_default_prefixes_and_a_list_its_own(self):
        self.assertEqual(self._launch(True), ["git", "ls", "rg"])
        self.assertEqual(self._launch(["git", "python", "git"]), ["git", "python"])

    def test_missing_empty_or_false_runs_no_command(self):
        for raw in ([], False, None):
            self.assertEqual(self._launch(raw), [], raw)
        self.assertEqual(tiers.launch(self.data, self.config, tiers.ATELIER, "claude", fresh=False)["commands"], [])

    def test_a_bad_value_runs_no_command(self):
        for raw in (["git", "rm -rf /"], ["git;ls"], ["Bash(*)"], ["*"], ["-x"], [""], [1], "git", {"git": 1},
                    ["a"] * 17 + ["b"]):
            self.assertEqual(self._launch(raw), [], raw)

    def test_only_claude_gets_commands_and_the_folder_stays_the_brain(self):
        self.assertEqual(self._launch(True, cli="grok"), [])
        self.brain.mkdir(exist_ok=True)
        self.assertEqual(tiers.atelier_dir({**self.config, "brain": {"root": str(self.brain), "commands": True}}),
                         self.brain)

    def test_an_ordinary_room_gets_no_commands(self):
        config = {"brain": {"root": str(self.brain), "commands": True}}
        self.assertNotIn("commands", tiers.launch(self.data, config, "room-1", "claude", fresh=False))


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
        from registry import facade

        path = self._config(self.config)
        self.addCleanup(facade.use_vault, None)
        notes = first_run.vault_start(self.data, path)
        self.assertEqual(len(notes), 1)
        self.assertEqual(facade._VAULT[0], self.root)
        self.assertTrue((self.root / "CLAUDE.md").is_file() and (self.root / "1-Projects").is_dir())
        self.assertEqual(get_topic(self.data, tiers.ATELIER)["title"], "Atelier")
        self.assertIn("claude", load_room(self.data, tiers.ATELIER).participants)
        (self.root / "CONTEXT.md").write_text("mine\n", encoding="utf-8")
        self.assertEqual(first_run.vault_start(self.data, path), [])
        self.assertEqual((self.root / "CONTEXT.md").read_text(encoding="utf-8"), "mine\n")


BASE = ["vault_root", "vault_notes", "vault_config", "chat_backends"]
TAIL = ["memory_job", "vault_log"]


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
        self.assertEqual(names.split()[15:], [*BASE, *TAIL])
        self.assertEqual(statuses, "ok ok ok ok")
        for name in names.split()[15:]:
            self.assertNotIn("_", setup_checks.BOOT_LABELS[name])

    def test_brain_row_only_with_brain_root_and_says_the_vault_is_used_when_missing(self):
        from cli_avatars.app import setup_checks

        make_vault.make(self.root, "small", 7)
        brain = Path(self._tmp) / "brain"
        config = {**self.config, "brain": {"root": str(brain)}}
        names, statuses = self._rows(config)
        self.assertEqual(names.split()[15:], [*BASE, "vault_brain", *TAIL])
        self.assertEqual(statuses, "ok ok ok fail ok")
        self.assertIn("vault", self._detail(config, "vault_brain"))
        self.assertEqual(setup_checks.BOOT_LABELS["vault_brain"], "Brain folder")
        brain.mkdir()
        self.assertEqual(self._rows(config)[1], "ok ok ok ok ok")

    def test_commands_row_only_with_the_key_and_fails_on_a_bad_value(self):
        from cli_avatars.app import setup_checks

        make_vault.make(self.root, "small", 7)
        config = {**self.config, "brain": {"commands": True}}
        names, statuses = self._rows(config)
        self.assertEqual(names.split()[15:], [*BASE, "vault_commands", *TAIL])
        self.assertEqual(statuses, "ok ok ok ok ok")
        self.assertIn("git, ls, rg", self._detail(config, "vault_commands"))
        self.assertEqual(setup_checks.BOOT_LABELS["vault_commands"], "Brain commands")
        bad = {**self.config, "brain": {"commands": ["git", "rm -rf /"]}}
        self.assertEqual(self._rows(bad)[1], "ok ok ok fail ok")
        self.assertIn("no command runs", self._detail(bad, "vault_commands"))

    def _detail(self, config: dict, name: str) -> str:
        path = Path(self._tmp) / "config.json"
        path.write_text(json.dumps(config), encoding="utf-8")
        code = ("import sys; from pathlib import Path; from cli_avatars.app.bootcheck import build_checks; "
                "print(next(c.fn()[1] for c in build_checks(Path(sys.argv[1]), Path(sys.argv[2]), "
                f"Path(sys.argv[3]), 1) if c.name == {name!r}))")
        return subprocess.run([sys.executable, "-c", code, str(ROOT), str(path), str(self.data)], cwd=ROOT,
                              capture_output=True, text=True, timeout=30, check=True).stdout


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
        self._probe()

    def test_with_brain_root_claude_runs_in_the_brain_and_accept_edits_gives_its_commands(self):
        self._probe("brain")

    def _probe(self, *extra):
        with tempfile.TemporaryDirectory() as tmp:
            env = dict(os.environ, CLI_AVATARS_DATA_DIR=str(Path(tmp) / "appdata"), HOME=str(Path(tmp) / "home"))
            result = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_vault_atelier_probe.py"), str(ROOT), str(Path(tmp) / "w"),
                 *extra],
                capture_output=True, text=True, timeout=110, env=env,
            )
        if result.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr[-3000:])
        self.assertTrue(result.stdout.rstrip().endswith("done"), result.stdout)


if __name__ == "__main__":
    unittest.main()
