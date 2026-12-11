"""SINGLEINSTANCE: one running Dungeon per user and data dir; a second launch raises the first and quits.

No Tk in this process: the launch test runs ``overlay.py`` as a child with no display. Windows calls are mocked.
"""

import json
import os
import socket
import subprocess  # noqa: TID251  # children hold the lock, and one launch runs as the user would start it
import sys
import tempfile
import threading
import time
import unittest
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

import claude_chat_hooks
import cli_avatars_emit
import emit_app
import events
from cli_avatars.desktop import single_instance
from cli_avatars.app import ops
from events import EventBus, EventSource, load_or_create_token

ROOT = Path(__file__).resolve().parent.parent
HOLD = (
    "import sys, time\n"
    "sys.path.insert(0, sys.argv[1])\n"
    "from cli_avatars.desktop.single_instance import acquire\n"
    "held = acquire(sys.argv[2], port=int(sys.argv[3]))\n"
    "print('held' if held else 'busy', flush=True)\n"
    "time.sleep(float(sys.argv[4]))\n"
)


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


class _FakeApp:
    """Answers one control request on a loopback port, like the running Dungeon's listener."""

    def __init__(self, data: Path, delay: float = 0.0) -> None:
        self.delay = delay
        self.token = load_or_create_token(data)
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.sock.bind(("127.0.0.1", 0))
        self.sock.settimeout(30)
        self.port = self.sock.getsockname()[1]
        self.verbs: list[str] = []
        self.thread = threading.Thread(target=self._answer, daemon=True)
        self.thread.start()

    def _answer(self) -> None:
        try:
            data, addr = self.sock.recvfrom(65535)
        except OSError:
            return
        packet = json.loads(data.decode("utf-8"))
        if packet.get("token") == self.token:
            self.verbs.append(packet.get("verb"))
            time.sleep(self.delay)
            self.sock.sendto(json.dumps({"id": packet.get("id"), "ok": True, "pid": 1}).encode("utf-8"), addr)

    def close(self) -> None:
        self.sock.close()
        self.thread.join(5)


class _Base(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.data = Path(self._tmp.name) / "data"
        self.data.mkdir()
        self.children: list[subprocess.Popen] = []
        self.held: list = []

    def tearDown(self):
        for held in self.held:
            held.release()
        for child in self.children:
            if child.poll() is None:
                child.kill()
            child.wait(10)
            child.stdout.close()
        events.close_logging()
        self._tmp.cleanup()

    def hold(self, data: Path | None = None, port: int = 1):
        held = single_instance.acquire(data or self.data, port=port)
        self.assertIsNotNone(held)
        self.held.append(held)
        return held

    def hold_in_child(self, seconds: float, port: int = 1) -> subprocess.Popen:
        """Another process holds the lock for ``seconds``, then exits (or is killed)."""
        child = subprocess.Popen([sys.executable, "-c", HOLD, str(ROOT), str(self.data), str(port), str(seconds)],
                                 stdout=subprocess.PIPE, text=True, shell=False)
        self.children.append(child)
        self.assertEqual(child.stdout.readline().strip(), "held")
        return child


class SecondLaunchTest(_Base):
    def test_second_launch_raises_the_running_one_and_starts_no_app(self):
        app = _FakeApp(self.data)
        self.addCleanup(app.close)
        self.hold(port=app.port)
        env = {k: v for k, v in os.environ.items() if k not in ("DISPLAY", "WAYLAND_DISPLAY")}
        env["CLI_AVATARS_DATA_DIR"] = str(self.data)
        proc = subprocess.run([sys.executable, str(ROOT / "overlay.py")], cwd=ROOT, env=env, capture_output=True,
                              text=True, timeout=60, shell=False)
        self.assertEqual(proc.returncode, 0, proc.stderr[-800:])
        self.assertEqual(app.verbs, ["raise"])
        log = (self.data / ops.APP_LOG).read_text(encoding="utf-8") if (self.data / ops.APP_LOG).exists() else ""
        self.assertNotIn("started pid", log)
        self.assertIn("already runs", log)

    def test_a_start_with_windows_launch_still_meets_the_gate(self):
        app = _FakeApp(self.data)
        self.addCleanup(app.close)
        self.hold(port=app.port)
        env = {k: v for k, v in os.environ.items() if k not in ("DISPLAY", "WAYLAND_DISPLAY")}
        env["CLI_AVATARS_DATA_DIR"] = str(self.data)
        proc = subprocess.run([sys.executable, str(ROOT / "overlay.py"), "--tray"], cwd=ROOT, env=env,
                              capture_output=True, text=True, timeout=60, shell=False)
        self.assertEqual(proc.returncode, 0, proc.stderr[-800:])
        self.assertIn("already runs", (self.data / ops.APP_LOG).read_text(encoding="utf-8"))

    def test_gate_asks_the_holder_on_its_recorded_port(self):
        self.hold_in_child(60, port=4321)
        asked = []
        held = single_instance.gate(self.data, ask=lambda port, verb: asked.append((port, verb)) or {"ok": True},
                                    grace=0.2)
        self.assertIsNone(held)
        self.assertEqual(asked, [(4321, "raise")])

    def test_running_app_answers_raise_by_showing_its_window(self):
        shown = []
        app = SimpleNamespace(root=None, config={}, _show_hud_win=lambda: shown.append(1))
        source = EventSource(EventBus(), port=0, data_dir=self.data, token=load_or_create_token(self.data))
        self.addCleanup(source.close)
        source.on_control = ops.Control(app, directory=self.data, call=lambda fn: fn()).handle
        reply = emit_app.ask(self.data, source.port, "raise")
        self.assertTrue(reply and reply.get("ok"), reply)
        self.assertEqual(shown, [1])


class StaleLockTest(_Base):
    def test_lock_file_of_a_dead_pid_is_taken_over(self):
        gone = subprocess.Popen([sys.executable, "-c", "pass"], shell=False)
        gone.wait(10)
        (self.data / single_instance.LOCK_FILE).write_text(json.dumps({"pid": gone.pid, "port": 1}), "utf-8")
        held = single_instance.gate(self.data, ask=lambda port, verb: self.fail("asked a dead app"))
        self.assertIsNotNone(held)
        self.held.append(held)
        self.assertEqual(single_instance.holder(self.data)["pid"], os.getpid())

    def test_lock_file_naming_a_live_other_program_is_taken_over(self):
        (self.data / single_instance.LOCK_FILE).write_text(json.dumps({"pid": os.getppid(), "port": 1}), "utf-8")
        held = single_instance.gate(self.data, ask=lambda port, verb: self.fail("asked another program"))
        self.assertIsNotNone(held)
        self.held.append(held)
        self.assertEqual(single_instance.holder(self.data)["pid"], os.getpid())

    def test_a_garbled_lock_file_is_taken_over(self):
        (self.data / single_instance.LOCK_FILE).write_bytes(b"\x00not json")
        held = single_instance.acquire(self.data, port=1)
        self.assertIsNotNone(held)
        self.held.append(held)

    def test_lock_frees_when_the_holder_dies(self):
        child = self.hold_in_child(60)
        self.assertIsNone(single_instance.acquire(self.data, record=False))
        child.kill()
        child.wait(10)
        held = single_instance.acquire(self.data, port=1)
        self.assertIsNotNone(held)
        self.held.append(held)


class RestartTest(_Base):
    def test_restart_stops_an_old_copy_that_did_not_quit(self):
        child = self.hold_in_child(60)
        held = single_instance.gate(self.data, restart_pid=child.pid, ask=lambda port, verb: self.fail("asked"),
                                    grace=10)
        self.assertIsNotNone(held)
        self.held.append(held)
        self.assertIsNotNone(child.wait(5), "the old copy still runs beside the new one")

    def test_restart_never_stops_a_copy_it_was_not_told_about(self):
        child = self.hold_in_child(60)
        held = single_instance.gate(self.data, restart_pid=child.pid + 100000,
                                    ask=lambda port, verb: {"ok": True}, grace=0.2)
        self.assertIsNone(held)
        self.assertIsNone(child.poll())

    def test_update_relaunch_waits_for_the_quitting_copy(self):
        child = self.hold_in_child(1.0)
        held = single_instance.gate(self.data, ask=lambda port, verb: None, grace=20)
        self.assertIsNotNone(held)
        self.held.append(held)
        self.assertIsNotNone(child.wait(5), "the new copy started before the old one was gone")

    def test_holder_that_neither_answers_nor_quits_gets_no_second_copy(self):
        child = self.hold_in_child(60)
        held = single_instance.gate(self.data, ask=lambda port, verb: None, grace=0.3)
        self.assertIsNone(held)
        self.assertIsNone(child.poll())

    def test_app_restart_cli_does_not_spawn_beside_a_busy_app(self):
        app = _FakeApp(self.data, delay=3.0)
        self.addCleanup(app.close)
        ops.write_app_json(self.data, [sys.executable, str(ROOT / "overlay.py")])
        spawned = []
        out, err = StringIO(), StringIO()
        with mock.patch.dict(os.environ, {"CLI_AVATARS_DATA_DIR": str(self.data)}), \
                mock.patch.object(emit_app, "spawn_detached", lambda argv, cwd: spawned.append(argv)), \
                redirect_stdout(out), redirect_stderr(err):
            code = cli_avatars_emit.main(["app", "restart", "--wait", "0", "--port", str(app.port)])
        self.assertEqual(spawned, [])
        self.assertEqual(code, 0, err.getvalue())
        self.assertEqual(app.verbs, ["restart"])


class EventsNeverStartTheAppTest(_Base):
    def test_hooks_and_emit_events_start_no_process(self):
        started = []
        payloads = [{"session_id": "s1", "cwd": self._tmp.name, "hook_event_name": name, "prompt": "hi"}
                    for name in ("SessionStart", "UserPromptSubmit", "PreToolUse", "Stop")]
        port = str(_free_port())
        with mock.patch.dict(os.environ, {"CLI_AVATARS_DATA_DIR": str(self.data)}), \
                mock.patch.object(subprocess, "Popen", lambda *a, **k: started.append(a)), \
                mock.patch.object(os, "system", lambda *a: started.append(a)), \
                redirect_stdout(StringIO()), redirect_stderr(StringIO()):
            for payload in payloads:
                claude_chat_hooks.main(json.dumps(payload).encode("utf-8"), directory=self.data, port=int(port))
            cli_avatars_emit.main(["state", "--source", "claude", "--id", "s1", "--state", "busy", "--port", port])
        self.assertEqual(started, [])
        self.assertFalse((self.data / single_instance.LOCK_FILE).exists())


class ScopeTest(_Base):
    def test_one_copy_per_data_dir(self):
        other = Path(self._tmp.name) / "other"
        self.hold()
        self.assertIsNone(single_instance.acquire(self.data, port=1))
        self.hold(other)

    def test_windows_named_mutex_scoped_by_user_and_data_dir(self):
        other = Path(self._tmp.name) / "other"
        name = single_instance.mutex_name(self.data)
        self.assertTrue(name.startswith("Local\\cli-avatars-"))
        self.assertEqual(name, single_instance.mutex_name(str(self.data) + os.sep))
        self.assertNotEqual(name, single_instance.mutex_name(other))
        with mock.patch.dict(os.environ, {"USERNAME": "someone-else", "USER": "someone-else"}):
            self.assertNotEqual(name, single_instance.mutex_name(self.data))

    def test_windows_second_mutex_is_refused_and_closed(self):
        closed = []
        with mock.patch.object(single_instance.sys, "platform", "win32"), \
                mock.patch.object(single_instance, "_create_mutex", lambda name: (77, True)), \
                mock.patch.object(single_instance, "_close_handle", closed.append):
            self.assertIsNone(single_instance.acquire(self.data, port=1))
        self.assertEqual(closed, [77])

    def test_windows_first_mutex_is_held_and_recorded(self):
        names, closed = [], []
        with mock.patch.object(single_instance.sys, "platform", "win32"), \
                mock.patch.object(single_instance, "_create_mutex", lambda name: names.append(name) or (88, False)), \
                mock.patch.object(single_instance, "_close_handle", closed.append):
            held = single_instance.acquire(self.data, port=4321)
            self.assertIsNotNone(held)
            self.assertEqual(closed, [])
            held.release()
        self.assertEqual(closed, [88])
        self.assertEqual(names, [single_instance.mutex_name(self.data)])
        self.assertEqual(single_instance.holder(self.data)["port"], 4321)


if __name__ == "__main__":
    unittest.main()
