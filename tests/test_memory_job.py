"""SECOND-BRAIN.1 phase 6 memory-job: the action log, the clock (fake time), the memory job (keeper only, 0 tokens),
theme folding with undo, the capped memory block, self-check rows 5-6 and the Log tab. Made-up notes. No Tk here:
the Log tab runs in a child process."""

from __future__ import annotations

import builtins
import json
import os
import shutil
import subprocess  # noqa: TID251  # the Log tab probe runs in a child; Popen is also faked to prove no CLI starts
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from vault import context, fold, jobs, layout, memjob, selfcheck  # noqa: E402
from vault import log as vlog  # noqa: E402

NOON = time.mktime((2031, 4, 9, 12, 0, 0, 0, 0, -1))
DAY = 86400
LEARN = "3-Resources/Memory/Learnings"


def snapshot(root: Path) -> dict:
    """Every file outside ``.dungeon`` as bytes: what a failed or repeated run must leave as it was."""
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in sorted(root.rglob("*"))
            if p.is_file() and ".dungeon" not in p.relative_to(root).parts}


class _Vault(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        layout.create(self.root)
        self.config = {"vault": {"root": str(self.root)}}

    def learn(self, name: str, *lines: str) -> Path:
        path = self.root / LEARN / f"{name}.md"
        path.parent.mkdir(parents=True, exist_ok=True)
        body = "".join(f"- {line}\n" for line in lines)
        path.write_text(f"---\ntype: learning\nname: {name}\n---\n# {name}\n{body}", encoding="utf-8")
        return path

    def themed(self):
        """Three lines on watering from two topics, one unrelated, one 40-60 % look-alike."""
        self.learn("garden", "Water the tomatoes early, before the sun (learning, [[Topics/home/garden]], 2031-03-02)",
                   "Paint the fence in spring (learning, [[Topics/home/fence]], 2031-03-03)")
        self.learn("plants", "water tomatoes early before sun! (learning, [[Topics/home/balcony]], 2031-03-09)",
                   "Water the tomatoes early before the hot sun (decision, [[Topics/home/garden]], 2031-03-20)",
                   "Water tomatoes and roses at dusk (learning, [[Topics/home/roses]], 2031-03-21)")


class LogTest(_Vault):
    def test_a_line_has_the_shape_and_never_text_or_a_full_path(self):
        self.assertTrue(vlog.write(self.root, "you", "chat.send", ref="Journal/2031-04-09.md", pc="desk", now=NOON,
                                   chars=42, text="hello secret plan"))
        vlog.write(self.root, "claude", "chat.reply", ref=str(self.root / "Journal" / "x.md"), pc="desk", now=NOON)
        vlog.write(self.root, "job:memory token=abc123def456", "job.run", ref="../outside.md", ok=False, pc="desk",
                   now=NOON)
        files = list((self.root / ".dungeon" / "log").glob("*.jsonl"))
        self.assertEqual([p.name for p in files], ["2031-04.desk.jsonl"])
        rows = [json.loads(line) for line in files[0].read_text(encoding="utf-8").splitlines()]
        self.assertEqual(set(rows[0]), {"t", "pc", "who", "verb", "ref", "ok", "chars"})
        self.assertEqual((rows[0]["who"], rows[0]["verb"], rows[0]["ref"], rows[0]["ok"], rows[0]["chars"]),
                         ("you", "chat.send", "Journal/2031-04-09.md", True, 42))
        raw = files[0].read_text(encoding="utf-8")
        for never in ("hello", str(self.root), "abc123def456", ".."):
            self.assertNotIn(never, raw)
        self.assertNotIn("ref", rows[1])
        self.assertEqual((rows[2]["ok"], rows[2]["verb"]), (False, "job.run"))
        with self.assertRaises(ValueError):
            vlog.write(self.root, "you", "say anything", pc="desk", now=NOON)

    def test_prune_removes_only_month_files_past_keep_days(self):
        for month in ("2031-01", "2031-02", "2031-03", "2031-04"):
            vlog.write(self.root, "app", "selfcheck", pc="desk", now=time.mktime((*map(int, month.split("-")), 5,
                                                                                    12, 0, 0, 0, 0, -1)))
        (self.root / ".dungeon" / "log" / "notes.txt").write_text("mine", encoding="utf-8")
        self.assertEqual(vlog.prune(self.root, 30, NOON), 2)
        left = sorted(p.name for p in (self.root / ".dungeon" / "log").iterdir())
        self.assertEqual(left, ["2031-03.desk.jsonl", "2031-04.desk.jsonl", "notes.txt"])

    def test_the_log_tab_reads_one_month_file(self):
        for day in range(1, 31):
            for n in range(40):
                vlog.write(self.root, "app", "file.write", ref=f"0-Inbox/{n}.md", pc="desk",
                           now=time.mktime((2031, 3, day, 9, n, 0, 0, 0, -1)))
        vlog.write(self.root, "you", "chat.send", pc="desk", now=NOON)
        vlog.write(self.root, "you", "chat.send", pc="laptop", now=NOON)
        opened = []
        real = builtins.open

        def counting(file, *args, **kw):
            if str(file).endswith(".jsonl"):
                opened.append(Path(file).name)
            return real(file, *args, **kw)

        with patch("builtins.open", counting):
            rows = vlog.month(self.root, "2031-03", pc="desk")
        self.assertEqual(opened, ["2031-03.desk.jsonl"])
        self.assertLessEqual(sum(len(json.dumps(r)) for r in rows), vlog.TAIL_BYTES)
        self.assertEqual(rows[-1]["ref"], "0-Inbox/39.md")


class ClockTest(_Vault):
    def setUp(self):
        super().setUp()
        self.now = NOON
        self.clock = jobs.Clock(self.root, pc="desk", now=lambda: self.now)
        self.ran = []

    def job(self, name, every=DAY, fail=False):
        def run(now):
            self.ran.append((name, now))
            if fail:
                raise OSError("disk")
            return {"items": 1}

        self.clock.add(name, lambda: every, run)

    def test_due_at_once_then_every_interval(self):
        self.job("memory")
        self.assertEqual(self.clock.tick(), ["memory"])
        self.now += DAY - 60
        self.assertEqual(self.clock.tick(), [])
        self.now += 60
        self.assertEqual(self.clock.tick(), ["memory"])
        state = json.loads((self.root / ".dungeon" / "jobs.desk.json").read_text(encoding="utf-8"))
        self.assertEqual((state["memory"]["last"], state["memory"]["ok"], state["memory"]["items"]),
                         (self.now, True, 1))

    def test_a_missed_run_is_caught_up_once(self):
        self.job("memory")
        self.clock.tick()
        self.now += 5 * DAY
        self.assertEqual(self.clock.tick(), ["memory"])
        self.assertEqual(self.clock.tick(), [])
        self.assertEqual(len(self.ran), 2)

    def test_off_never_runs_but_run_now_does(self):
        self.job("memory", every=None)
        self.assertEqual(self.clock.tick(), [])
        self.assertTrue(self.clock.run_now("memory"))
        self.assertEqual(self.ran, [("memory", NOON)])

    def test_one_job_at_a_time(self):
        gate, inside = threading.Event(), threading.Event()

        def slow(now):
            inside.set()
            gate.wait(5)
            return {}

        self.clock.add("slow", lambda: DAY, slow)
        self.job("memory")
        worker = threading.Thread(target=self.clock.run_now, args=("slow",))
        worker.start()
        inside.wait(5)
        self.assertEqual(self.clock.tick(), [])
        self.assertFalse(self.clock.run_now("memory"))
        gate.set()
        worker.join(5)
        self.assertEqual(self.clock.tick(), ["memory"])

    def test_each_run_is_one_job_run_line_and_a_failure_is_logged_not_raised(self):
        self.job("memory", fail=True)
        self.assertEqual(self.clock.tick(), ["memory"])
        rows = vlog.month(self.root, "2031-04", pc="desk")
        self.assertEqual([(r["who"], r["verb"], r["ok"]) for r in rows], [("job:memory", "job.run", False)])
        self.assertFalse(self.clock.state()["memory"]["ok"])


class FoldTest(_Vault):
    def test_words_tag_and_thresholds(self):
        self.assertEqual(fold.words("¡Regá las Plantas, temprano!"), {"rega", "plantas", "temprano"})
        self.assertGreaterEqual(fold.similar("Water the tomatoes early", "water tomatoes EARLY!"), 0.6)
        self.assertLess(fold.similar("Water the tomatoes early", "Paint the fence"), 0.4)

    def test_three_lines_from_two_sources_fold_into_one_theme_note(self):
        self.themed()
        before = snapshot(self.root)
        plan = fold.plan(self.root)
        self.assertEqual([(t.name, len(t.lines)) for t in plan.themes], [("water-tomatoes-early", 3)])
        self.assertEqual(len(plan.suggested), 1)
        self.assertIn("roses", plan.suggested[0][0] + plan.suggested[0][1])
        fold.apply(self.root, plan)
        note = (self.root / "3-Resources/Memory/Themes/water-tomatoes-early.md").read_text(encoding="utf-8")
        self.assertIn("type: theme", note)
        self.assertIn("count: 3", note)
        self.assertIn("first: 2031-03-02", note)
        self.assertIn("last: 2031-03-20", note)
        self.assertIn("[[Topics/home/balcony]]", note)
        self.assertEqual(sum(1 for ln in note.splitlines() if ln.startswith("- ")), 1)
        self.assertIn("×3", note)
        garden = (self.root / LEARN / "garden.md").read_text(encoding="utf-8")
        self.assertNotIn("tomatoes", garden)
        self.assertIn("Paint the fence", garden)
        self.assertIn("roses", (self.root / LEARN / "plants.md").read_text(encoding="utf-8"))
        folded = (self.root / "4-Archive/folded/water-tomatoes-early.md").read_text(encoding="utf-8")
        moved = [ln for ln in folded.splitlines() if ln.startswith("- ")]
        self.assertEqual(len(moved), 3)
        self.assertTrue(all("tomatoes" in ln for ln in moved), moved)
        self.assertNotEqual(snapshot(self.root), before)

    def test_same_tag_folds_and_one_source_does_not(self):
        self.learn("a", "Back up the photos #backup (learning, [[Topics/x/a]], 2031-01-01)",
                   "Label every drive #backup (learning, [[Topics/x/b]], 2031-01-02)",
                   "Test a restore twice a year #backup (learning, [[Topics/x/a]], 2031-01-03)")
        self.learn("b", "Feed the cat at seven (learning, [[Topics/y/cat]], 2031-01-01)",
                   "feed the cat at seven sharp (learning, [[Topics/y/cat]], 2031-01-05)",
                   "Feed the cat at seven, always (learning, [[Topics/y/cat]], 2031-01-09)")
        self.assertEqual([t.name for t in fold.plan(self.root).themes], ["backup"])

    def test_undo_restores_the_lines_byte_identical_and_it_is_not_folded_again(self):
        self.themed()
        before = snapshot(self.root)
        fold.apply(self.root, fold.plan(self.root))
        (self.root / "3-Resources/Memory/Themes/water-tomatoes-early.md").unlink()
        self.assertEqual(fold.undo_deleted(self.root), ["water-tomatoes-early"])
        self.assertEqual(snapshot(self.root), before)
        self.assertEqual(fold.plan(self.root).themes, [])

    def test_the_memory_block_is_capped_and_in_the_context(self):
        self.learn("many", *(f"Fact number {n} about the shed roof and the gutter (learning, [[Topics/h/{n}]], "
                             f"2031-02-01)" for n in range(200)))
        block = fold.block(self.root)
        self.assertLessEqual(len(block), fold.BLOCK_CAP)
        self.assertEqual(fold.BLOCK_CAP, 1500)
        self.assertIn("Fact number 0 about the shed roof", block)
        self.assertNotIn("[[", block)
        self.assertIn("memory:\n" + block.splitlines()[0], context.build(self.root))


class MemoryJobTest(_Vault):
    def setUp(self):
        super().setUp()
        self.themed()
        inbox = self.root / "3-Resources/Memory/inbox/cli-avatars-NOW.md"
        inbox.parent.mkdir(parents=True)
        inbox.write_text("## 2031-04-08 10:00 · topic: home/shed · cat: shed\n- type: learning\n"
                         "- text: Oil the shed hinges in autumn\n- source: desk\n", encoding="utf-8")

    def test_every_keeper_and_off(self):
        self.assertEqual(memjob.every({}), DAY)
        self.assertEqual(memjob.every({"memory": {"job": {"every": "15m"}}}), 900)
        self.assertEqual(memjob.every({"memory": {"job": {"every": "7d"}}}), 7 * DAY)
        self.assertIsNone(memjob.every({"memory": {"job": {"every": "off"}}}))
        self.assertEqual(memjob.every({"memory": {"job": {"every": "5m"}}}), DAY)
        self.assertTrue(memjob.keeper({}, self.root, "desk"))
        self.assertFalse(memjob.keeper({}, self.root, "laptop"))
        self.assertTrue(memjob.keeper({"memory": {"job": {"keeper": True}}}, self.root, "laptop"))
        self.assertFalse(memjob.keeper({"memory": {"job": {"keeper": False}}}, self.root, "desk"))

    def test_only_the_keeper_runs_off_is_honoured_and_run_now_only_on_the_keeper(self):
        for config, pc, expect in (({}, "desk", ["memory"]), ({"memory": {"job": {"every": "off"}}}, "desk", []),
                                   ({"memory": {"job": {"keeper": False}}}, "laptop", [])):
            clock = jobs.Clock(self.root, pc=pc, now=lambda: NOON)
            memjob.register(clock, config, self.root)
            self.assertEqual(clock.tick(), expect, (config, pc))
        clock = jobs.Clock(self.root, pc="laptop", now=lambda: NOON)
        memjob.register(clock, {}, self.root)
        self.assertFalse(clock.run_now("memory"))

    def test_one_run_merges_folds_indexes_and_logs_with_no_process(self):
        before = len(fold.block(self.root, cap=10**6))
        with patch("subprocess.Popen", side_effect=AssertionError("no CLI")), \
                patch("subprocess.run", side_effect=AssertionError("no CLI")):
            clock = jobs.Clock(self.root, pc="desk", now=lambda: NOON)
            memjob.register(clock, {}, self.root)
            self.assertEqual(clock.tick(), ["memory"])
        mem = self.root / "3-Resources/Memory"
        self.assertIn("Oil the shed hinges", (mem / "Learnings/shed.md").read_text(encoding="utf-8"))
        self.assertEqual((mem / "inbox/cli-avatars-NOW.md").read_bytes(), b"")
        index = (mem / "MEMORY.md").read_text(encoding="utf-8")
        self.assertIn("[[Themes/water-tomatoes-early]]", index)
        self.assertIn("[[Learnings/shed]]", index)
        row = vlog.month(self.root, "2031-04", pc="desk")[-1]
        self.assertEqual((row["who"], row["verb"], row["ok"], row["folded"], row["themes"]),
                         ("job:memory", "job.run", True, 3, 1))
        self.assertEqual(row["chars_before"], before + len("Oil the shed hinges in autumn") + 1)
        self.assertLess(row["chars_after"], row["chars_before"])

    def test_a_second_run_changes_zero_bytes(self):
        memjob.run(self.root, NOON)
        after = snapshot(self.root)
        memjob.run(self.root, NOON + DAY)
        self.assertEqual(snapshot(self.root), after)

    def test_a_failure_at_each_step_leaves_the_vault_byte_identical(self):
        before = snapshot(self.root)
        for step in memjob.STEPS:
            with self.subTest(step=step), patch.object(memjob, step, side_effect=OSError("injected")):
                with self.assertRaises(OSError):
                    memjob.run(self.root, NOON)
                self.assertEqual(snapshot(self.root), before)


class SelfcheckRowsTest(_Vault):
    def test_rows_five_and_six(self):
        names = [name for name, _ in selfcheck.checks(self.config)]
        self.assertEqual(names[-2:], ["memory_job", "vault_log"])
        self.assertEqual(selfcheck.check_memory_job(self.config, self.root, "desk", NOON),
                         ("ok", "keeper, every 24h, not run yet"))
        clock = jobs.Clock(self.root, pc="desk", now=lambda: NOON)
        memjob.register(clock, {}, self.root)
        clock.tick()
        self.assertEqual(selfcheck.check_memory_job(self.config, self.root, "desk", NOON + 3600),
                         ("ok", "keeper, every 24h, last run 1h ago"))
        self.assertEqual(selfcheck.check_memory_job(self.config, self.root, "desk", NOON + 4 * DAY)[0], "fail")
        self.assertEqual(selfcheck.check_memory_job(self.config, self.root, "laptop", NOON),
                         ("ok", "not the keeper PC"))
        off = {**self.config, "memory": {"job": {"every": "off"}}}
        self.assertEqual(selfcheck.check_memory_job(off, self.root, "desk", NOON), ("ok", "off"))
        (self.root / ".dungeon" / "jobs.desk.json").write_text("{bad", encoding="utf-8")
        self.assertEqual(selfcheck.check_memory_job(self.config, self.root, "desk", NOON),
                         ("fail", "job state unreadable"))
        self.assertEqual(selfcheck.check_log(self.root, "desk", NOON), ("ok", "this PC's log takes lines"))
        self.assertEqual(vlog.month(self.root, "2031-04", pc="desk")[-1]["verb"], "selfcheck")


class LogTabTest(unittest.TestCase):
    def test_the_log_tab_shows_the_job_and_run_now(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = subprocess.run([sys.executable, str(ROOT / "tests" / "_log_panel_probe.py"), str(ROOT), tmp],
                                    capture_output=True, text=True, timeout=60, env=dict(os.environ))
        if result.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr[-3000:])
        self.assertTrue(result.stdout.rstrip().endswith("done"), result.stdout)


if __name__ == "__main__":
    unittest.main()
