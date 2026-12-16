"""RESOURCE-SAFETY: CLI cap and queue, RAM watchdog, tray status, slower hidden scans. No Tk, no real CLI."""

from __future__ import annotations

import subprocess  # noqa: TID251  # the Tk probe runs in a child, like test_close_choice
import sys
import tempfile
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
TESTS = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(TESTS))

from fake_cli_host import FakeCliUnsupported, install_fake_cli  # noqa: E402
from sessions import SessionInfo  # noqa: E402

from cli_avatars.app import resources  # noqa: E402
from cli_avatars.runner import cli_runner  # noqa: E402
from cli_avatars.tuning import TUNING  # noqa: E402
from cli_avatars.world.scanner import HIDDEN_SLOWDOWN, PROC_RESCAN_S, SessionScanner  # noqa: E402


def _wait(pred, timeout=5.0):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if pred():
            return True
        time.sleep(0.02)
    return pred()


class Queue(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        root = Path(self._tmp.name)
        self.work = root / "keep"
        self.work.mkdir()
        (self.work / "fake-cli-mode.txt").write_text("sleep", encoding="utf-8")
        try:
            script = install_fake_cli(root)
        except FakeCliUnsupported as exc:
            self.skipTest(str(exc))
        self.binary = cli_runner.confirm_binary(cli_runner.resolve_binary("claude", finder=lambda _n: str(script)))
        self.before = cli_runner.max_running()
        cli_runner.set_max_running(2)
        self.runs = []

    def tearDown(self):
        cli_runner.stop_all(timeout=2)
        cli_runner.set_max_running(self.before)
        self._tmp.cleanup()

    def _start(self, room):
        run = cli_runner.start(user_action=cli_runner.UserAction.from_ui_event("enter"), room_id=room, cli="claude",
                               binary=self.binary, working_dir=self.work, prompt="light the torches", timeout_s=30)
        self.runs.append(run)
        return run

    def test_third_run_waits_in_a_visible_queue(self):
        first, second = self._start("west"), self._start("east")
        third = self._start("north")
        self.assertFalse(first.queued or second.queued)
        self.assertTrue(third.queued)
        self.assertIsNone(third.pid)
        self.assertEqual(third.position(), 1)
        rows = cli_runner.snapshot()
        self.assertEqual(sorted((r.room_id, r.queued) for r in rows),
                         [("east", False), ("north", True), ("west", False)])

    def test_queued_run_starts_when_a_slot_frees(self):
        first = self._start("west")
        self._start("east")
        third = self._start("north")
        first.stop()
        first.wait(timeout=5)
        self.assertTrue(_wait(lambda: not third.queued and third.pid))
        self.assertTrue(third.is_running())
        self.assertEqual(third.position(), 0)

    def test_stopping_a_queued_run_never_starts_it(self):
        self._start("west")
        self._start("east")
        third = self._start("north")
        third.stop()
        result = third.wait(timeout=2)
        self.assertEqual(result.outcome, cli_runner.OUTCOME_STOPPED)
        self.assertIsNone(third.pid)
        self.assertNotIn("north", [r.room_id for r in cli_runner.snapshot()])

    def test_one_run_per_room_counts_the_queue(self):
        self._start("west")
        self._start("east")
        self._start("north")
        with self.assertRaises(cli_runner.CliRejected):
            self._start("north")

    def test_queue_needs_the_click_like_any_start(self):
        self._start("west")
        self._start("east")
        with self.assertRaises(cli_runner.CliRejected):
            cli_runner.start(user_action="timer", room_id="north", cli="claude", binary=self.binary,
                             working_dir=self.work, prompt="x")
        self.assertNotIn("north", [r.room_id for r in cli_runner.snapshot()])

    def test_raising_the_cap_starts_the_queue(self):
        self._start("west")
        self._start("east")
        third = self._start("north")
        cli_runner.set_max_running(3)
        self.assertTrue(_wait(lambda: not third.queued and third.pid))

    def test_stop_all_empties_the_queue(self):
        self._start("west")
        self._start("east")
        third = self._start("north")
        cli_runner.stop_all(timeout=2)
        self.assertEqual(cli_runner.snapshot(), [])
        self.assertIsNone(third.pid)

    def test_idle_time_counts_from_the_last_output(self):
        run = self._start("west")
        row = cli_runner.snapshot()[0]
        self.assertEqual(row.pid, run.pid)
        self.assertGreaterEqual(row.idle_s, 0.0)
        self.assertLess(row.idle_s, 5.0)


class Settings(unittest.TestCase):
    def test_defaults(self):
        got = resources.resource_settings({})
        self.assertEqual((got.max_clis, got.ram_limit_mb, got.idle_close_min), (2, 0, 10))

    def test_bad_values_fall_back_and_clamp(self):
        got = resources.resource_settings({"resources": {"max_clis": 40, "ram_limit_mb": "lots", "idle_close_min": 0}})
        self.assertEqual((got.max_clis, got.ram_limit_mb, got.idle_close_min), (6, 0, 1))

    def test_with_resources_copies(self):
        config = {"desktop": {"on_close": "ask"}}
        updated = resources.with_resources(config, max_clis=3)
        self.assertEqual(updated["resources"]["max_clis"], 3)
        self.assertNotIn("resources", config)

    def test_limit_is_a_quarter_of_ram_unless_set(self):
        self.assertEqual(resources.limit_mb(resources.resource_settings({}), 16384), 4096)
        self.assertEqual(resources.limit_mb(resources.resource_settings({"resources": {"ram_limit_mb": 2048}}),
                                            16384), 2048)


def _row(room, idle_s, queued=False, pid=10):
    return cli_runner.RunInfo(room_id=room, cli="claude", pid=None if queued else pid, queued=queued, idle_s=idle_s)


class Watchdog(unittest.TestCase):
    def test_usage_sums_app_and_each_cli_tree(self):
        rows = [_row("west", 1, pid=11), _row("east", 1, pid=12), _row("north", 0, queued=True)]
        use = resources.usage(rows, app_mb=200.0, tree_mb={11: 300.0, 12: 500.0}.get)
        self.assertEqual((use.running, use.queued, use.cli_mb, use.app_mb), (2, 1, 800.0, 200.0))
        self.assertEqual(use.total_mb, 1000.0)

    def test_over_the_limit_closes_only_idle_runs(self):
        rows = [_row("west", 30), _row("east", 900), _row("north", 5000, queued=True)]
        self.assertEqual([r.room_id for r in resources.to_close(rows, 600)], ["east"])

    def test_a_working_run_is_never_closed(self):
        self.assertEqual(resources.to_close([_row("west", 10), _row("east", 599)], 600), [])

    def test_warning_names_what_was_closed(self):
        use = resources.Usage(running=2, queued=0, cli_mb=4500.0, app_mb=300.0)
        text = resources.warn_text(use, 4096, [_row("east", 900)])
        self.assertIn("4.7 GB", text)
        self.assertIn("4.0 GB", text)
        self.assertIn("Claude in east", text)
        self.assertIn("idle 15 min", text)
        self.assertIn("nothing idle to close", resources.warn_text(use, 4096, []))


class TrayStatus(unittest.TestCase):
    def test_status_line(self):
        use = resources.Usage(running=2, queued=1, cli_mb=1100.0, app_mb=230.0)
        self.assertEqual(resources.status_line(use), "2 CLIs running · 1 queued · 1.3 GB RAM")
        idle = resources.Usage(running=0, queued=0, cli_mb=0.0, app_mb=180.0)
        self.assertEqual(resources.status_line(idle), "No CLI running · 180 MB RAM")

    def test_badge_shows_the_count(self):
        from PIL import Image

        from cli_avatars.desktop.tray import badge

        base = Image.new("RGBA", (32, 32), (40, 60, 120, 255))
        none, two, three = badge(base, 0), badge(base, 2), badge(base, 3)
        self.assertEqual(none.tobytes(), base.tobytes())
        self.assertNotEqual(two.tobytes(), base.tobytes())
        self.assertNotEqual(two.tobytes(), three.tobytes())
        self.assertEqual(base.getpixel((31, 31)), (40, 60, 120, 255))


class _Tray:
    def __init__(self):
        self.title, self.icon, self.notes = "", None, []

    def notify(self, message, title=None):
        self.notes.append(message)

    def update_menu(self):
        pass


class WatchLoop(unittest.TestCase):
    def setUp(self):
        from PIL import Image

        from cli_avatars.app import ram_watch

        self.watch = ram_watch
        self.stopped = []
        self.app = SimpleNamespace(config={"resources": {"ram_limit_mb": 1000, "idle_close_min": 10}}, _tray=_Tray(),
                                   _tray_base=Image.new("RGBA", (32, 32), (40, 60, 120, 255)), _tray_count=0)

    def _check(self, rows, app_mb=100.0, trees=None):
        return self.watch.check(self.app, rows=rows, app_mb=app_mb, tree_mb=(trees or {}).get, total_mb=16384,
                                stop=lambda room, cli: self.stopped.append(room) or True, log=lambda _t: None)

    def test_under_the_limit_only_updates_the_tray(self):
        self._check([_row("west", 900, pid=11)], trees={11: 300.0})
        self.assertEqual(self.stopped, [])
        self.assertEqual(self.app._tray.notes, [])
        self.assertIn("1 CLI running", self.app._tray.title)
        self.assertIn("400 MB", self.app._tray.title)
        self.assertEqual(self.app._tray_count, 1)

    def test_over_the_limit_warns_and_closes_idle_ones(self):
        rows = [_row("west", 20, pid=11), _row("east", 900, pid=12)]
        closed = self._check(rows, trees={11: 600.0, 12: 500.0})
        self.assertEqual(self.stopped, ["east"])
        self.assertEqual([r.room_id for r in closed], ["east"])
        self.assertEqual(len(self.app._tray.notes), 1)
        self.assertIn("Closed: Claude in east", self.app._tray.notes[0])

    def test_the_warning_is_not_repeated_every_check(self):
        rows = [_row("west", 20, pid=11)]
        for _ in range(3):
            self._check(rows, trees={11: 1500.0})
        self.assertEqual(len(self.app._tray.notes), 1)
        self._check(rows, trees={11: 100.0})
        self._check(rows, trees={11: 1500.0})
        self.assertEqual(len(self.app._tray.notes), 2, "a new crossing warns again")

    def test_install_sets_the_cap_from_settings(self):
        caps, scheduled = [], []
        app = SimpleNamespace(config={"resources": {"max_clis": 3}},
                              root=SimpleNamespace(after=lambda ms, fn: scheduled.append(ms)))
        with patch.object(self.watch, "_tools", lambda: SimpleNamespace(set_cap=caps.append)):
            self.watch.install(app)
        self.assertEqual(caps, [3])
        self.assertEqual(scheduled, [self.watch.EVERY_MS])

    def test_hidden_checks_less_often(self):
        self.assertGreater(self.watch.HIDDEN_EVERY_MS, self.watch.EVERY_MS)


class _Pane:
    def __init__(self):
        self.lines, self.status, self.later = [], [], []

    def _write(self, text, tag):
        self.lines.append((text, tag))

    def _status(self, text):
        self.status.append(text)

    def _after(self, fn, ms=0):
        self.later.append(fn)


class QueueNote(unittest.TestCase):
    def setUp(self):
        from cli_avatars.app import run_queue

        self.run_queue = run_queue
        self.pane = _Pane()
        self.request = SimpleNamespace(cli="claude")

    def test_a_running_start_says_nothing_more(self):
        self.run_queue.show(self.pane, self.request, SimpleNamespace(queued=False, pid=7), 2)
        self.assertEqual((self.pane.lines, self.pane.later), ([], []))

    def test_queued_then_started(self):
        proc = SimpleNamespace(queued=True, pid=None, position=lambda: 2)
        self.run_queue.show(self.pane, self.request, proc, 2)
        self.assertIn("Claude waits in the queue (#2): 2 CLIs already running", self.pane.lines[0][0])
        self.assertIn("Stop takes it out", self.pane.lines[0][0])
        self.assertEqual(self.pane.status[-1], "Queued #2 · starts when a CLI ends")
        self.pane.later.pop()()
        self.assertEqual(len(self.pane.lines), 1, "still queued: no new note")
        proc.queued, proc.pid = False, 99
        self.pane.later.pop()()
        self.assertIn("Claude started", self.pane.lines[-1][0])
        self.assertEqual(self.pane.later, [])

    def test_stopped_while_queued_ends_quietly(self):
        proc = SimpleNamespace(queued=True, pid=None, position=lambda: 1)
        self.run_queue.show(self.pane, self.request, proc, 2)
        proc.queued = False
        self.pane.later.pop()()
        self.assertEqual(len(self.pane.lines), 1)
        self.assertEqual(self.pane.later, [])



class SettingsRows(unittest.TestCase):
    def test_rows_save_and_apply_the_cap(self):
        proc = subprocess.run([sys.executable, str(TESTS / "_resources_probe.py"), str(ROOT)], cwd=ROOT,
                              capture_output=True, text=True, timeout=120, shell=False)
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for name in ("rows show settings", "rows save", "cap applies now"):
            self.assertIn(f"ok {name}", proc.stdout)


class _Source:
    def __init__(self, rows):
        self.rows = rows

    def scan(self):
        return list(self.rows)


class _Proc:
    def __init__(self, pid, name, cmdline, cwd, calls):
        self.info = {"pid": pid, "name": name}
        self.pid, self._cmd, self._cwd, self._calls = pid, cmdline, cwd, calls

    def cmdline(self):
        self._calls.append(self.pid)
        return self._cmd

    def cwd(self):
        return self._cwd


def _session(aid, workspace):
    return SessionInfo(agent_id=aid, name=aid, status="idle", skin="caine", is_demo=False,
                       workspace_hash=workspace, source="claude", last_seen=100.0)


class Scanner(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.procs = [_Proc(41, "node", ["node", "claude"], "/w/keep", self.calls),
                      _Proc(42, "bash", ["bash"], "/w", self.calls)]
        self.scanner = SessionScanner(sources=[_Source([_session("west1234", "-w-keep")])], listen=False)

    def _scan(self):
        with patch("psutil.process_iter", side_effect=lambda *_a, **_k: iter(self.procs)):
            self.scanner._scan()
        return self.scanner.get_agents()

    def test_pid_matched_and_only_claude_names_are_read(self):
        agents = self._scan()
        self.assertEqual(agents["west1234"].pid, 41)
        self.assertEqual(self.calls, [41])

    def test_nothing_changed_skips_the_process_scan(self):
        self._scan()
        with patch("psutil.process_iter") as walk:
            self.scanner._scan()
            walk.assert_not_called()
        self.assertEqual(self.scanner.get_agents()["west1234"].pid, 41)

    def test_a_changed_session_or_the_max_skip_scans_again(self):
        self._scan()
        self.scanner._source.inner.sources[0].rows = [_session("west1234", "-w-keep"), _session("east5678", "-w")]
        self._scan()
        self.assertEqual(len(self.calls), 1, "a known pid is not read again")
        self.scanner._proc_at -= PROC_RESCAN_S + 1
        with patch("psutil.process_iter", side_effect=lambda *_a, **_k: iter(self.procs)) as walk:
            self.scanner._scan()
            walk.assert_called_once()

    def test_hidden_scans_less_often(self):
        self.assertEqual(self.scanner.interval(), TUNING.session_scan_rate)
        self.scanner.hidden = True
        self.assertEqual(self.scanner.interval(), TUNING.session_scan_rate * HIDDEN_SLOWDOWN)
        self.assertGreaterEqual(HIDDEN_SLOWDOWN, 3)


class TickTellsTheScanner(unittest.TestCase):
    def test_hidden_flag_follows_the_dungeon(self):
        from cli_avatars.app import pool

        for state, hidden in (("iconic", True), ("withdrawn", True), ("normal", False), ("zoomed", False)):
            app = SimpleNamespace(root=SimpleNamespace(state=lambda s=state: s), scanner=SimpleNamespace(hidden=None))
            pool.note_hidden(app)
            self.assertIs(app.scanner.hidden, hidden, state)


if __name__ == "__main__":
    unittest.main()
