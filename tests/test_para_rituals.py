"""SECOND-BRAIN.1 phase 7 para-rituals: the rituals as jobs on the clock (0 tokens, keeper only, off honoured), the
Journal reports, waiting-on and habits, archive after N days, Inbox items filed by your action only, projects and
areas with goal and next step, the MCP vault tools (read only, inside the vault) and the Obsidian kit. Made-up notes.
No Tk here: the PARA tab runs in a child process."""

from __future__ import annotations

import os
import shutil
import subprocess  # noqa: TID251  # the PARA tab probe runs in a child; Popen is also faked to prove no CLI starts
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from events import EventRejected  # noqa: E402
from vault import jobs, kit, layout, para, rituals, store  # noqa: E402
from vault import log as vlog  # noqa: E402

NOON = time.mktime((2031, 4, 9, 12, 0, 0, 0, 0, -1))
DAY = 86400


def snapshot(root: Path) -> dict:
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in sorted(root.rglob("*"))
            if p.is_file() and ".dungeon" not in p.relative_to(root).parts}


class _Vault(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        layout.create(self.root)
        (self.root / "1-Projects/garden").mkdir(parents=True)
        (self.root / "1-Projects/garden/CONTEXT.md").write_text(
            "---\ntype: project\ngoal: a tidy garden by spring\n---\n# Garden\n", encoding="utf-8")
        (self.root / "2-Areas/home").mkdir(parents=True)
        (self.root / "2-Areas/home/CONTEXT.md").write_text(
            "---\ntype: area\ngoal: a calm home\nnext: sort the attic\n---\n# Home\n\n## Habits\n"
            "- [ ] water the plants\n- [ ] ten minutes of piano\n", encoding="utf-8")
        self.rake = store.new_task(self.root, "garden", "Rake the leaves", next="buy a rake")
        self.fence = store.new_task(self.root, "garden", "Paint the fence", status="blocked",
                                    waiting="the neighbour's ladder")
        self.old = store.new_task(self.root, "garden", "Plant the bulbs", status="done",
                                  updated="2031-03-20T10:00:00Z")
        self.new = store.new_task(self.root, "garden", "Mend the gate", status="done",
                                  updated="2031-04-08T10:00:00Z")
        self.old.with_name("plant-the-bulbs.chat.md").write_text("# chat\n", encoding="utf-8")


class RitualClockTest(_Vault):
    def test_defaults_and_off(self):
        self.assertEqual(rituals.every({}, "morning"), DAY)
        self.assertEqual(rituals.every({}, "weekly"), 7 * DAY)
        self.assertEqual(rituals.every({}, "archive"), DAY)
        self.assertEqual(rituals.after_days({}), 7)
        self.assertEqual(rituals.after_days({"rituals": {"archive_days": 30}}), 30)
        self.assertEqual(rituals.every({"rituals": {"morning": "12h"}}, "morning"), 12 * 3600)
        self.assertIsNone(rituals.every({"rituals": {"weekly": "off"}}, "weekly"))
        self.assertEqual(rituals.every({"rituals": {"morning": "5m"}}, "morning"), DAY)

    def test_each_ritual_is_on_the_clock_keeper_only_and_off_honoured(self):
        clock = jobs.Clock(self.root, pc="desk", now=lambda: NOON)
        rituals.register(clock, {}, self.root)
        self.assertEqual(sorted(clock.jobs), ["archive", "morning", "weekly"])
        with patch("subprocess.Popen", side_effect=AssertionError("no CLI")), \
                patch("subprocess.run", side_effect=AssertionError("no CLI")):
            self.assertEqual(sorted(clock.tick()), ["archive", "morning", "weekly"])
        rows = vlog.month(self.root, "2031-04", pc="desk")
        self.assertEqual(sorted(r["who"] for r in rows if r["verb"] == "job.run"),
                         ["job:archive", "job:morning", "job:weekly"])
        self.assertTrue(all(r["ok"] for r in rows))
        off = jobs.Clock(self.root, pc="desk", now=lambda: NOON + 30 * DAY)
        rituals.register(off, {"rituals": {"morning": "off", "weekly": "off", "archive": "off"}}, self.root)
        self.assertEqual(off.tick(), [])
        away = jobs.Clock(self.root, pc="laptop", now=lambda: NOON + 30 * DAY)
        rituals.register(away, {}, self.root)
        self.assertEqual(away.tick(), [])
        self.assertFalse(away.run_now("morning"))

    def test_rituals_never_touch_the_inbox(self):
        (self.root / "0-Inbox/idea.md").write_text("call the plumber\n", encoding="utf-8")
        before = {p: p.read_bytes() for p in (self.root / "0-Inbox").iterdir()}
        clock = jobs.Clock(self.root, pc="desk", now=lambda: NOON)
        rituals.register(clock, {}, self.root)
        clock.tick()
        self.assertEqual({p: p.read_bytes() for p in (self.root / "0-Inbox").iterdir()}, before)


class ReportTest(_Vault):
    def test_the_morning_report_is_named_by_date_and_a_second_run_changes_zero_bytes(self):
        numbers = rituals.morning(self.root, NOON)
        path = self.root / "Journal/2031-04-09.morning.md"
        text = path.read_text(encoding="utf-8")
        for part in ("a tidy garden by spring", "buy a rake", "sort the attic", "Paint the fence",
                     "the neighbour's ladder", "- [ ] water the plants", "- [ ] ten minutes of piano"):
            self.assertIn(part, text)
        self.assertEqual(numbers["written"], 1)
        before = snapshot(self.root)
        self.assertEqual(rituals.morning(self.root, NOON + 3600)["written"], 0)
        self.assertEqual(snapshot(self.root), before)

    def test_the_weekly_review_lists_done_tasks_and_a_second_run_changes_zero_bytes(self):
        rituals.weekly(self.root, NOON)
        text = (self.root / "Journal/2031-04-09.weekly.md").read_text(encoding="utf-8")
        self.assertIn("Mend the gate", text)
        self.assertNotIn("Plant the bulbs", text)
        self.assertIn("Inbox: 0", text)
        before = snapshot(self.root)
        rituals.weekly(self.root, NOON + 60)
        self.assertEqual(snapshot(self.root), before)

    def test_waiting_on_lists_open_tasks_with_waiting(self):
        rows = para.waiting(self.root)
        self.assertEqual([(r["title"], r["waiting"]) for r in rows], [("Paint the fence", "the neighbour's ladder")])

    def test_archive_moves_done_tasks_after_n_days_with_their_chat(self):
        numbers = rituals.archive(self.root, NOON, 7)
        self.assertEqual(numbers["moved"], 1)
        self.assertFalse(self.old.exists())
        self.assertTrue((self.root / "4-Archive/garden/tasks/plant-the-bulbs.md").is_file())
        self.assertTrue((self.root / "4-Archive/garden/tasks/plant-the-bulbs.chat.md").is_file())
        self.assertTrue(self.new.exists() and self.rake.exists())
        before = snapshot(self.root)
        self.assertEqual(rituals.archive(self.root, NOON, 7)["moved"], 0)
        self.assertEqual(snapshot(self.root), before)


class InboxTest(_Vault):
    def setUp(self):
        super().setUp()
        (self.root / "0-Inbox/inbox.md").write_text("# Inbox\n\n- Fix the bike light\n- Ideas for the shelf\n",
                                                    encoding="utf-8")
        (self.root / "0-Inbox/recipe.md").write_text("pancakes\n", encoding="utf-8")

    def test_items_are_lines_and_files(self):
        self.assertEqual([i["text"] for i in para.inbox(self.root)],
                         ["Fix the bike light", "Ideas for the shelf", "recipe"])

    def test_filing_moves_an_item_to_a_para_folder(self):
        line, _shelf, recipe = para.inbox(self.root)
        made = para.file_item(self.root, line, "1-Projects/garden")
        self.assertEqual(made, "1-Projects/garden/tasks/fix-the-bike-light.md")
        self.assertIn("title: Fix the bike light", (self.root / made).read_text(encoding="utf-8"))
        self.assertEqual(para.file_item(self.root, recipe, "3-Resources"), "3-Resources/recipe.md")
        self.assertEqual((self.root / "3-Resources/recipe.md").read_text(encoding="utf-8"), "pancakes\n")
        self.assertEqual([i["text"] for i in para.inbox(self.root)], ["Ideas for the shelf"])
        self.assertEqual((self.root / "0-Inbox/inbox.md").read_text(encoding="utf-8"),
                         "# Inbox\n\n- Ideas for the shelf\n")

    def test_filing_refuses_a_folder_outside_para(self):
        item = para.inbox(self.root)[0]
        for bad in ("Journal", "../elsewhere", ".dungeon", "1-Projects/../../x", "0-Inbox"):
            with self.assertRaises(ValueError, msg=bad):
                para.file_item(self.root, item, bad)


class ProjectsTest(_Vault):
    def test_projects_and_areas_with_goal_and_next_step(self):
        rows = {(r["kind"], r["name"]): r for r in para.areas(self.root)}
        garden, home = rows[("project", "garden")], rows[("area", "home")]
        self.assertEqual((garden["goal"], garden["next"], garden["open"]), ("a tidy garden by spring", "buy a rake", 2))
        self.assertEqual((home["goal"], home["next"]), ("a calm home", "sort the attic"))


class McpVaultTest(_Vault):
    def test_read_only_and_paths_outside_the_vault_refused(self):
        from cli_avatars_mcp import vault_tools

        before = snapshot(self.root)
        listed = vault_tools.vault_list("1-Projects/garden", root=self.root)
        self.assertIn("1-Projects/garden/CONTEXT.md", listed)
        self.assertIn("a tidy garden", vault_tools.vault_read("1-Projects/garden/CONTEXT.md", root=self.root))
        outside = self.root.parent / f"{self.root.name}-secret.md"
        outside.write_text("secret", encoding="utf-8")
        self.addCleanup(outside.unlink)
        for bad in ("../" + outside.name, str(outside), ".dungeon/vault.json", "~/x.md"):
            with self.assertRaises(EventRejected, msg=bad):
                vault_tools.vault_read(bad, root=self.root)
        with self.assertRaises(EventRejected):
            vault_tools.vault_list("..", root=self.root)
        with self.assertRaises(EventRejected):
            vault_tools.vault_read("CLAUDE.md", root=None)
        self.assertEqual(snapshot(self.root), before)


class KitTest(_Vault):
    def test_the_kit_writes_only_missing_files_and_a_second_run_changes_zero_bytes(self):
        (self.root / ".obsidian").mkdir()
        (self.root / ".obsidian/appearance.json").write_text('{"theme": "mine"}', encoding="utf-8")
        made = kit.install(self.root)
        self.assertIn(".obsidian/snippets/cli-avatars.css", made)
        for name in ("task", "person", "theme"):
            self.assertIn(f"3-Resources/Templates/{name}.md", made)
        self.assertNotIn(".obsidian/appearance.json", made)
        self.assertEqual((self.root / ".obsidian/appearance.json").read_text(encoding="utf-8"), '{"theme": "mine"}')
        before = {p: p.read_bytes() for p in self.root.rglob("*") if p.is_file()}
        self.assertEqual(kit.install(self.root), [])
        self.assertEqual({p: p.read_bytes() for p in self.root.rglob("*") if p.is_file()}, before)


class ParaTabTest(unittest.TestCase):
    def test_the_para_tab_shows_rituals_inbox_projects_and_the_kit_button(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = subprocess.run([sys.executable, str(ROOT / "tests" / "_para_panel_probe.py"), str(ROOT), tmp],
                                    capture_output=True, text=True, timeout=60, env=dict(os.environ))
        if result.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr[-3000:])
        self.assertTrue(result.stdout.rstrip().endswith("done"), result.stdout)


if __name__ == "__main__":
    unittest.main()
