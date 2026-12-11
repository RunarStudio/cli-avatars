"""SECOND-BRAIN.1 phase 8: the realistic limits L1-L4 and L6 on made-up vaults (tools/make_vault.py, 2031). No Tk.

Quick bars are counts (files read, bytes, characters) on preset ``small``; the wall-clock bars on preset ``busy`` run
only with ``CLI_AVATARS_SLOW=1`` (``python tools/run_tests.py --slow``). L5 is ``test_vault_two_writers``.
"""

from __future__ import annotations

import builtins
import json
import os
import shutil
import sys
import tempfile
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tests"))

import make_vault  # noqa: E402
import run_tests  # noqa: E402
from vault import chatlog, context, fold, jobs, layout, memjob, selfcheck, store  # noqa: E402
from vault import log as vlog  # noqa: E402
from vault.board import VaultStore  # noqa: E402
from vault.watch import Watcher  # noqa: E402

SLOW = os.environ.get("CLI_AVATARS_SLOW") == "1"
NOON = time.mktime((2031, 4, 9, 12, 0, 0, 0, 0, -1))
REAL_OPEN = builtins.open


class _Counted:
    """A file handle that adds what it reads to ``tally[key]``."""

    def __init__(self, handle, tally: dict, key: str) -> None:
        self._handle, self._tally, self._key = handle, tally, key

    def read(self, *args):
        data = self._handle.read(*args)
        self._tally[self._key] = self._tally.get(self._key, 0) + len(data)
        return data

    def __getattr__(self, name):
        return getattr(self._handle, name)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self._handle.close()


class Reads:
    """Bytes read per file through ``open`` and ``Path.read_bytes``/``read_text`` while active."""

    def __init__(self) -> None:
        self.bytes: dict[str, int] = {}
        self.whole: list[str] = []

    def open(self, file, mode="r", *args, **kwargs):
        handle = REAL_OPEN(file, mode, *args, **kwargs)
        return _Counted(handle, self.bytes, str(file)) if "r" in mode and "+" not in mode else handle

    def __enter__(self):
        real_bytes, real_text = Path.read_bytes, Path.read_text

        def read_bytes(path):
            self.whole.append(str(path))
            return real_bytes(path)

        def read_text(path, *args, **kwargs):
            self.whole.append(str(path))
            return real_text(path, *args, **kwargs)

        self._patches = [patch("builtins.open", self.open), patch.object(Path, "read_bytes", read_bytes),
                         patch.object(Path, "read_text", read_text)]
        for item in self._patches:
            item.start()
        return self

    def __exit__(self, *exc):
        for item in reversed(self._patches):
            item.stop()


def snapshot(root: Path) -> dict:
    """Bytes and mtime of every file outside ``.dungeon``: what a read-only pass must leave as it was."""
    return {p.relative_to(root).as_posix(): (p.read_bytes(), p.stat().st_mtime_ns) for p in sorted(root.rglob("*"))
            if p.is_file() and layout.APP not in p.relative_to(root).parts}


def memory_snapshot(root: Path) -> dict:
    """Every file but the log, ``.dungeon`` included: what a failed memory run must put back."""
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in sorted(root.rglob("*"))
            if p.is_file() and "log" not in p.relative_to(root).parts}


class _Vault(unittest.TestCase):
    preset = "small"

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.root = self.tmp / "vault"
        make_vault.make(self.root, self.preset, 7)
        self.data = self.tmp / "data"
        self.data.mkdir()
        self.config = {"vault": {"root": str(self.root)}}
        self.projects = sorted(p.name for p in (self.root / layout.PROJECTS).iterdir() if p.is_dir())

    def task_notes(self) -> list[Path]:
        return [p for p in (self.root / layout.PROJECTS).glob("*/tasks/*.md") if not p.name.endswith(".chat.md")]


def year(root: Path, weeks: int, lines: int, themes: int) -> None:
    """``weeks`` weekly reviews and ``lines`` learning lines, 6 per theme for ``themes`` themes, the rest unique."""
    for week in range(weeks):
        day = time.strftime("%Y-%m-%d", time.localtime(NOON - (weeks - week) * 7 * 86400))
        path = root / layout.JOURNAL / f"{day}.weekly.md"
        path.write_text(f"# Week of {day}\n\n## Done\n- mend the fence {week}\n- sort the attic {week}\n",
                        encoding="utf-8")
    files: dict[str, list[str]] = {}
    for n in range(lines):
        theme = n // 6 if n < themes * 6 else None
        source = f"src{n % 7}"
        day = f"2031-{1 + n % 12:02d}-{1 + n % 28:02d}"
        text = (f"Water the {theme} bed at dusk #theme-{theme}" if theme is not None
                else f"step{n} alpha{n} beta{n} with the kettle")
        files.setdefault(f"learn{n % 20}", []).append(f"- {text} (learning, [[Topics/home/{source}]], {day})\n")
    folder = root / fold.LEARNINGS
    folder.mkdir(parents=True, exist_ok=True)
    for name, rows in files.items():
        (folder / f"{name}.md").write_text(f"---\ntype: learning\nname: {name}\n---\n# {name}\n" + "".join(rows),
                                           encoding="utf-8")


class BusyVaultL1(_Vault):
    """L1: opening the vault reads frontmatter only, an idle watcher pass is one stat per file, the context is capped."""

    def test_open_reads_only_the_frontmatter_of_task_notes(self):
        for n in range(150):
            store.new_task(self.root, self.projects[n % 3], f"Sort the pantry shelf number {n} " + "x" * 80,
                           status="doing", next="label every jar " * 6)
        with Reads() as reads:
            text = context.build(self.root)
        notes = {str(p) for p in self.task_notes()}
        self.assertFalse(notes & set(reads.whole), "a task note was read whole on open")
        over = {k: v for k, v in reads.bytes.items() if k in notes and v > 4096}
        self.assertEqual(over, {}, "more than the 4 KB head of a task note")
        self.assertLessEqual(len(text), context.CAP)

    def test_an_idle_watcher_pass_is_one_stat_per_file_and_no_read(self):
        watcher = Watcher(self.root)
        watcher.poll()
        files = len(list((self.root / layout.PROJECTS).glob("*/tasks/*.md")))
        calls = []
        real_stat, real_lstat = os.stat, os.lstat

        def counted(real):
            def call(*args, **kwargs):
                calls.append(args[0])
                return real(*args, **kwargs)
            return call

        with patch("builtins.open", side_effect=AssertionError("an idle pass reads no file")), \
                patch("os.stat", counted(real_stat)), patch("os.lstat", counted(real_lstat)):
            self.assertEqual(watcher.poll(), set())
        self.assertEqual(len(calls), files)


class LongChatsL2(_Vault):
    """L2: a 50,000-line chat shows from its last 64 KB; the Log tab reads one month file; prune keeps the recent."""

    def test_a_50000_line_chat_shows_from_its_last_64_kb(self):
        path = layout.journal(self.root, "2031-03-15")
        with REAL_OPEN(path, "w", encoding="utf-8", newline="\n") as handle:
            handle.write("# 2031-03-15\n\n")
            for n in range(12_500):
                handle.write(f"### 09:{n % 60:02d} · {'You' if n % 2 else 'Claude'}\n\nline {n} of the garden plan\n\n")
        self.assertGreaterEqual(len(path.read_text(encoding="utf-8").splitlines()), 50_000)
        reads = Reads()
        with patch("vault.chatlog.open", reads.open, create=True):
            rows = chatlog.tail(path, 20)
        self.assertLessEqual(sum(reads.bytes.values()), chatlog.TAIL_BYTES)
        self.assertEqual(len(rows), 20)
        self.assertEqual(rows[-1][2], "line 12499 of the garden plan")

    def test_the_log_tab_reads_one_month_file_of_30_days_by_1000_lines(self):
        folder = self.root / vlog.DIR
        for month in ("2031-02", "2031-03", "2031-04"):
            for pc in ("pc-a", "pc-b"):
                with REAL_OPEN(folder / f"{month}.{pc}.jsonl", "w", encoding="utf-8") as handle:
                    for n in range(30_000 if (month, pc) == ("2031-04", "pc-a") else 10):
                        row = {"t": f"{month}-{1 + n // 1000:02d}T09:00:00", "pc": pc, "who": "app",
                               "verb": "job.run", "ok": True, "n": n}
                        handle.write(json.dumps(row) + "\n")
        reads = Reads()
        with patch("vault.log.open", reads.open, create=True):
            rows = vlog.month(self.root, "2031-04", "pc-a")
        self.assertEqual(list(reads.bytes), [str(folder / "2031-04.pc-a.jsonl")])
        self.assertLessEqual(sum(reads.bytes.values()), vlog.TAIL_BYTES)
        self.assertEqual(rows[-1]["n"], 29_999)

    def test_prune_removes_only_old_month_files(self):
        folder = self.root / vlog.DIR
        names = [f"2031-0{m}.{pc}.jsonl" for m in (1, 2, 3, 4) for pc in ("pc-a", "pc-b")] + ["notes.txt"]
        for name in names:
            (folder / name).write_text("{}\n", encoding="utf-8")
        self.assertEqual(vlog.prune(self.root, 30, NOON), 4)
        self.assertEqual(sorted(p.name for p in folder.iterdir()),
                         sorted(n for n in names if not n.startswith(("2031-01", "2031-02"))))


class BrokenFilesL3(_Vault):
    """L3: bad, empty, binary, 5 MB, accented and conflict-copy notes; the rest loads, nothing is rewritten."""

    def setUp(self):
        super().setUp()
        tasks = self.root / layout.PROJECTS / self.projects[0] / "tasks"
        (tasks / "bad-frontmatter.md").write_text("---\ntitle: [unclosed\n: : :\nstatus\n", encoding="utf-8")
        (tasks / "empty.md").write_bytes(b"")
        (tasks / "blob.md").write_bytes(bytes(range(256)) * 8)
        (tasks / "huge.md").write_bytes(b"---\ntitle: Huge\n---\n" + b"compost " * 655_360)
        (tasks / "café-señal.md").write_text("---\ntitle: Café señal\nstatus: doing\n---\nÑandú.\n", encoding="utf-8")
        (tasks / "rake (conflicted copy 2031-03-14).md").write_text("---\ntitle: Rake\n---\n", encoding="utf-8")

    def rows(self) -> dict:
        return {name: fn() for name, fn in selfcheck.checks(self.config, found=lambda _cli: True)}

    def test_the_rest_loads_the_bad_notes_are_counted_and_nothing_is_rewritten(self):
        before = snapshot(self.root)
        text = context.build(self.root)
        board = VaultStore(self.root, self.data)
        cards = [c for p in self.projects for c in board.list(p)]
        Watcher(self.root).poll()
        rows = self.rows()
        self.assertIn("Café señal", text)
        titles = {c["title"] for c in cards}
        self.assertIn("Café señal", titles)
        self.assertNotIn("Huge", titles)
        self.assertEqual(len(cards), len(self.task_notes()) - 2)
        self.assertEqual(rows["vault_notes"][0], "fail")
        self.assertIn("2 unreadable, 1 conflict copies", rows["vault_notes"][1])
        self.assertEqual(rows["vault_root"][0], "ok")
        self.assertEqual(snapshot(self.root), before)

    def test_a_vanished_folder_is_a_failed_row_not_a_crash_or_a_new_folder(self):
        watcher, board = Watcher(self.root), VaultStore(self.root, self.data)
        watcher.poll()
        clock = jobs.Clock(self.root, pc="pc-a", now=lambda: NOON)
        memjob.register(clock, self.config, self.root)
        shutil.rmtree(self.root)
        self.assertTrue(watcher.poll())
        self.assertEqual([c for p in self.projects for c in board.list(p)], [])
        self.assertEqual(context.build(self.root), "")
        rows = self.rows()
        self.assertEqual(rows["vault_root"], ("fail", "vault folder missing"))
        clock.tick()
        self.assertFalse(self.root.exists(), "a vanished vault came back as a partial folder")


class NoNetworkL4(_Vault):
    """L4: with sockets failing, everything but the chat works; a send whose CLI is missing, fails or hangs ends as one
    error line in the journal and one in the log, and the caller never waits."""

    def test_vault_features_work_with_every_socket_failing(self):
        refuse = OSError("no network in this test")
        with patch("socket.socket", side_effect=refuse), patch("socket.create_connection", side_effect=refuse), \
                patch("socket.getaddrinfo", side_effect=refuse):
            self.assertIn("open tasks:", context.build(self.root))
            board = VaultStore(self.root, self.data)
            card = board.list(self.projects[0])[0]
            board.update(card["id"], lambda c: ({**c, "column": "review"}, []))
            self.assertEqual(board.get(card["id"])["column"], "review")
            clock = jobs.Clock(self.root, pc="pc-a", now=lambda: NOON)
            memjob.register(clock, self.config, self.root)
            self.assertEqual(clock.tick(), [memjob.NAME])
            rows = {name: fn() for name, fn in selfcheck.checks(self.config, found=lambda _cli: False)}
        self.assertEqual(rows["chat_backends"], ("fail", "Claude missing, Grok off"))
        self.assertEqual({k for k, v in rows.items() if v[0] != "ok"}, {"chat_backends"})
        self.assertTrue(jobs.read_state(self.root, "pc-a")[memjob.NAME]["ok"])


class ChatSendL4(_Vault):
    """L4: one Atelier send through ``chat_window.launch_cli`` with a fake CLI that is missing, exits 1 or hangs."""

    def setUp(self):
        super().setUp()
        import chat_window
        from cli_avatars.runner import cli_runner
        from fake_cli_host import install_fake_cli

        self.chat_window, self.runner = chat_window, cli_runner
        self.bin = self.tmp / "bin"
        self.bin.mkdir()
        self.binary = install_fake_cli(self.bin)
        self.script = self.bin / ("fake-claude-script.py" if sys.platform == "win32" else "fake-claude")
        self.journal = layout.journal(self.root, "2031-03-15")

    def request(self, done: list):
        pin = self.runner.confirm_binary(self.runner.resolve_binary("claude", finder=lambda _n: str(self.binary)))
        return SimpleNamespace(
            room_id="atelier", cli="claude", working_dir=self.root, mode="plan", session_id=None,
            pin={"path": pin.path, "size": pin.size, "mtime_ns": pin.mtime_ns, "shim": pin.shim},
            topic_title="Atelier", open_cards=(), on_line=lambda _line: None, on_done=done.append,
            journal=str(self.journal), tier="main", model=None)

    def send(self, body: str):
        self.script.write_text("#!/usr/bin/env python3\nimport sys, time\nsys.stdin.read()\n" + body + "\n",
                               encoding="utf-8", newline="\n")
        done: list = []
        request = self.request(done)
        real = self.runner.start
        with patch.object(self.runner, "start", lambda **kw: real(**{**kw, "timeout_s": 1.0})):
            began = time.perf_counter()
            process = self.chat_window.launch_cli(request, "What is open?")
            returned = time.perf_counter() - began
            result = process.wait(timeout=15)
        return result, returned, done

    def assert_one_error(self):
        rows = chatlog.tail(self.journal, 10)
        self.assertEqual([r[1] for r in rows], ["You", "App"])
        errors = [r for r in vlog.month(self.root) if r["verb"] == "error"]
        self.assertEqual(len(errors), 1)
        self.assertFalse(errors[0]["ok"])

    def test_a_cli_exiting_1_ends_as_one_error_line(self):
        result, returned, done = self.send("sys.exit(1)")
        self.assertEqual((result.outcome, len(done)), ("error", 1))
        self.assertLess(returned, 1.0)
        self.assert_one_error()

    def test_a_hanging_cli_ends_at_the_runner_timeout_and_the_caller_never_waits(self):
        result, returned, done = self.send("time.sleep(60)")
        self.assertEqual(result.outcome, "timeout")
        self.assertLess(returned, 1.0)
        self.assert_one_error()

    def test_a_missing_cli_ends_as_one_error_line(self):
        done: list = []
        request = self.request(done)
        self.binary.unlink()
        with self.assertRaises(self.runner.CliRejected):
            self.chat_window.launch_cli(request, "What is open?")
        self.assert_one_error()


class MemoryYearL6(_Vault):
    """L6: a year of memory (52 weekly reviews; quick: 200 lines, 20 themes): a 2nd run changes 0 bytes, undo is
    byte-identical, the block is capped, a failure at any step leaves the vault byte-identical."""

    lines, themes = 200, 20

    def setUp(self):
        super().setUp()
        year(self.root, 52, self.lines, self.themes)
        self.learnings = {p.name: p.read_bytes() for p in (self.root / fold.LEARNINGS).glob("*.md")}

    def test_a_failure_at_each_step_leaves_the_vault_byte_identical(self):
        before = memory_snapshot(self.root)
        for step in memjob.STEPS:
            real = getattr(memjob, step)

            def broken(*args, real=real):
                real(*args)
                raise OSError("disk full in this test")

            with self.subTest(step=step), patch.object(memjob, step, broken), self.assertRaises(OSError):
                memjob.run(self.root, NOON)
            self.assertEqual(memory_snapshot(self.root), before, step)

    def test_a_second_run_changes_nothing_undo_restores_and_the_block_is_capped(self):
        first = memjob.run(self.root, NOON)
        self.assertEqual((first["themes"], first["folded"]), (self.themes, self.themes * 6))
        after = memory_snapshot(self.root)
        memjob.run(self.root, NOON + 86400)
        self.assertEqual(memory_snapshot(self.root), after)
        self.assertLessEqual(len(fold.block(self.root)), fold.BLOCK_CAP)
        self.assertLessEqual(len(context.build(self.root)), context.CAP)
        (self.root / fold.THEMES / "theme-7.md").unlink()
        memjob.run(self.root, NOON + 2 * 86400)
        for theme in (self.root / fold.THEMES).glob("*.md"):
            theme.unlink()
        memjob.run(self.root, NOON + 3 * 86400)
        self.assertEqual({p.name: p.read_bytes() for p in (self.root / fold.LEARNINGS).glob("*.md")}, self.learnings)
        self.assertEqual(list((self.root / fold.FOLDED).glob("*.md")), [])


class SlowGate(unittest.TestCase):
    """The wall-clock set runs only with ``--slow`` or ``CLI_AVATARS_SLOW=1``."""

    def test_run_tests_slow_sets_the_flag_and_the_plain_run_does_not(self):
        for argv, flag in (([], None), (["--slow"], "1")):
            seen = []

            def fake(command, env, **_kw):
                seen.append(env.get("CLI_AVATARS_SLOW"))
                return SimpleNamespace(returncode=0, stdout="Ran 1 test\n", stderr="")

            with patch.dict(os.environ, {}, clear=False), patch.object(run_tests.subprocess, "run", fake), \
                    patch("builtins.print"):
                os.environ.pop("CLI_AVATARS_SLOW", None)
                self.assertEqual(run_tests.main(argv), 0)
            self.assertEqual(set(seen), {flag})

    def test_without_the_flag_every_slow_test_is_skipped(self):
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("CLI_AVATARS_SLOW", None)
            suite = unittest.defaultTestLoader.loadTestsFromTestCase(SlowLimits)
            result = unittest.TestResult()
            with patch.object(sys.modules[__name__], "SLOW", False):
                suite.run(result)
        self.assertEqual((result.testsRun, len(result.skipped)), (suite.countTestCases(), suite.countTestCases()))


class SlowLimits(_Vault):
    """Slow set: preset ``busy`` (5 projects, 100 tasks, 1,000 notes) and a full year of memory; best of 3 timings."""

    preset = "busy"

    def setUp(self):
        if not SLOW:
            self.skipTest("slow set: python tools/run_tests.py --slow")
        super().setUp()

    @staticmethod
    def best(fn, runs: int = 3) -> float:
        times = []
        for _ in range(runs):
            began = time.perf_counter()
            fn()
            times.append(time.perf_counter() - began)
        return min(times)

    def test_l1_busy_vault_open_under_2_s_and_an_idle_pass_under_200_ms(self):
        self.assertEqual(len(list((self.root / layout.RESOURCES / "Notes").glob("*.md"))), 1000)
        self.assertEqual(len(self.task_notes()), 100)
        self.assertLess(self.best(lambda: context.build(self.root)), 2.0)
        watcher = Watcher(self.root)
        watcher.poll()
        self.assertLess(self.best(watcher.poll), 0.2)
        self.assertLessEqual(len(context.build(self.root)), context.CAP)

    def test_l6_a_year_of_memory_runs_under_30_s_and_a_second_run_changes_nothing(self):
        year(self.root, 52, 2000, 200)
        began = time.perf_counter()
        first = memjob.run(self.root, NOON)
        self.assertLess(time.perf_counter() - began, 30.0)
        self.assertEqual(first["themes"], 200)
        after = memory_snapshot(self.root)
        memjob.run(self.root, NOON + 86400)
        self.assertEqual(memory_snapshot(self.root), after)
        self.assertLessEqual(len(fold.block(self.root)), fold.BLOCK_CAP)


if __name__ == "__main__":
    unittest.main()
