"""MVP.4: the Wake buttons' wiring: resume or new session with handover, Shift, Grok's Dispatch, mitosis, cues. No Tk."""

from __future__ import annotations

import ast
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cli_avatars.app import task_detail, wake_art, wake_cues, wake_cursor, wake_grok, wake_mitosis  # noqa: E402
from cli_avatars.app import wake_wire as ww  # noqa: E402
from cli_avatars.runner.cli_runner import CliRejected  # noqa: E402
from vault import exchange, task_note  # noqa: E402

NOTE = "---\ntitle: Pulir la lente\n---\n\n# Pulir la lente\n\n## Checklist de cierre\n\n- [x] Paño\n- [ ] Brillo\n"
MIN = 60.0


class Opener:
    def __init__(self, fail=None):
        self.calls, self.fail, self.alive = [], fail, True

    def __call__(self, cli, args, cwd):
        if self.fail:
            raise self.fail
        self.calls.append((cli, list(args), Path(cwd)))
        return self

    def poll(self):
        return None if self.alive else 0


class WakeWireTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.note = Path(self.tmp.name) / "1-Projects" / "faro" / "tasks" / "pulir-lente.md"
        self.note.parent.mkdir(parents=True)
        self.note.write_text(NOTE, encoding="utf-8")
        self.links = ww.Links()
        self.ids = iter(f"00000000-0000-4000-8000-00000000000{i}" for i in range(1, 10))

    def tearDown(self):
        self.tmp.cleanup()

    def wake(self, cli, now, shift=False, opener=None, flush=lambda: task_detail.SAVED):
        return ww.wake(cli, rel="1-Projects/faro/tasks/pulir-lente.md", title="Pulir la lente", note=self.note,
                       links=self.links, now=now, shift=shift, window_s=40 * MIN, opener=opener or Opener(),
                       flush=flush, new_id=lambda: next(self.ids))

    def test_resume_or_new_at_39_and_41_minutes_and_shift(self):
        link = ww.Link("claude", "id", at=0.0)
        self.assertEqual(ww.decide("claude", None, 10.0, False, 40 * MIN), ww.NEW)
        self.assertEqual(ww.decide("claude", link, 39 * MIN, False, 40 * MIN), ww.RESUME)
        self.assertEqual(ww.decide("claude", link, 41 * MIN, False, 40 * MIN), ww.NEW)
        self.assertEqual(ww.decide("claude", link, 39 * MIN, True, 40 * MIN), ww.NEW)
        self.assertEqual(ww.decide("cursor", link, 39 * MIN, False, 40 * MIN), ww.RESUME)
        self.assertEqual(ww.decide("grok", link, 1.0, False, 40 * MIN), ww.DISPATCH)
        self.assertEqual(ww.window_s({}), 40 * MIN)
        self.assertEqual(ww.window_s({"ui": {"wake_resume_min": 15}}), 15 * MIN)

    def test_new_session_writes_the_handover_and_links_the_task(self):
        room = task_note.room_dir(self.note)
        exchange.add(room, "puntos", "Mirar el borde.", when=0)
        opener = Opener()
        out = self.wake("claude", 100.0, opener=opener)
        self.assertEqual(out.action, ww.NEW)
        cli, args, cwd = opener.calls[0]
        self.assertEqual((cli, cwd), ("claude", room))
        self.assertEqual(args[-3:-1], ["--session-id", "00000000-0000-4000-8000-000000000001"])
        self.assertIn("handover.md", args[-1])
        hand = (room / "handover.md").read_text(encoding="utf-8")
        for part in ("Pulir la lente", "- [x] Paño", "- [ ] Brillo", "Mirar el borde.", "exchange.md", "novedades"):
            self.assertIn(part, hand)
        self.assertEqual(self.links.get(out.rel, "claude").session, "00000000-0000-4000-8000-000000000001")

    def test_resume_reuses_the_session_and_shift_forces_new(self):
        opener = Opener()
        self.wake("claude", 0.0, opener=opener)
        opener.alive = False
        out = self.wake("claude", 39 * MIN, opener=opener)
        self.assertEqual(out.action, ww.RESUME)
        self.assertEqual(opener.calls[-1][1][:2], ["--resume", "00000000-0000-4000-8000-000000000001"])
        out = self.wake("claude", 40 * MIN, shift=True, opener=opener)
        self.assertEqual(out.action, ww.NEW)
        self.assertEqual(opener.calls[-1][1][-2], "00000000-0000-4000-8000-000000000002")

    def test_a_session_still_open_is_not_started_twice(self):
        opener = Opener()
        self.wake("claude", 0.0, opener=opener)
        out = self.wake("claude", 5 * MIN, opener=opener)
        self.assertEqual((out.action, len(opener.calls)), (ww.OPEN, 1))
        self.assertTrue(out.notice)

    def test_flush_runs_first_and_a_conflict_stops_the_wake(self):
        seen = []
        opener = Opener()
        self.wake("cursor", 0.0, opener=opener, flush=lambda: seen.append("flush") or task_detail.SAVED)
        self.assertEqual(seen, ["flush"])
        out = self.wake("cursor", 1.0, shift=True, opener=opener, flush=lambda: task_detail.CONFLICT)
        self.assertEqual((out.action, len(opener.calls)), (ww.NONE, 1))
        self.assertIn("Reload", out.notice)

    def test_cursor_and_grok_arguments(self):
        opener = Opener()
        self.wake("cursor", 0.0, opener=opener)
        self.assertNotIn("--session-id", opener.calls[0][1])
        opener.alive = False
        self.wake("cursor", 60.0, opener=opener)
        self.assertEqual(opener.calls[1][1], ["resume"])
        out = self.wake("grok", 0.0, opener=opener)
        self.assertEqual(out.action, ww.DISPATCH)
        self.assertEqual(opener.calls[2][1][:2], ["-s", "00000000-0000-4000-8000-000000000002"])

    def test_missing_cli_is_a_notice_not_a_crash(self):
        out = self.wake("claude", 0.0, opener=Opener(CliRejected("binary not found")))
        self.assertEqual(out.action, ww.NONE)
        self.assertIn("Claude", out.notice)
        self.assertIsNone(self.links.get(out.rel, "claude"))
        out = self.wake("grok", 0.0, opener=Opener(OSError("gone")))
        self.assertEqual(out.action, ww.NONE)

    def test_mitosis_splits_one_cell_into_two(self):
        self.assertEqual(len(wake_mitosis.frames(wake_grok)), wake_grok.FRAMES["dispatch"])
        for mod in (wake_art, wake_cursor):
            frames = wake_mitosis.frames(mod)
            self.assertGreaterEqual(len(frames), 16)
            self.assertEqual(frames[0].size, (wake_mitosis.WIDTH, wake_art.H))
            last = frames[-1].getchannel("A")
            left, right = last.crop((0, 0, wake_art.W, wake_art.H)), last.crop(
                (wake_mitosis.WIDTH - wake_art.W, 0, wake_mitosis.WIDTH, wake_art.H))
            self.assertEqual(left.tobytes(), right.tobytes())
            self.assertIsNotNone(left.getbbox())
            middle = frames[0].getchannel("A").crop((0, 0, 8, wake_art.H))
            self.assertIsNone(middle.getbbox())

    def test_cues_are_sound(self):
        for name in wake_cues.NAMES:
            wave = wake_cues.sound(name)
            self.assertGreater(len(wave), 2000)
            self.assertGreater(float(abs(wave).max()), 0.0)
        from cli_avatars.app import cues

        self.assertTrue(cues.wav("mitosis").startswith(b"RIFF"))

    def test_open_console_takes_fixed_words_only(self):
        from unittest import mock

        from cli_avatars.runner import cli_runner

        room = task_note.room_dir(self.note)
        room.mkdir()
        fake = Path(self.tmp.name) / "claude"
        fake.write_bytes(b"x")
        with self.assertRaises(CliRejected):
            cli_runner.open_console("claude", ["a; rm -rf"], room, finder=lambda _n: str(fake))
        with self.assertRaises(CliRejected):
            cli_runner.open_console("claude", ["ok"], room / "missing", finder=lambda _n: str(fake))
        with self.assertRaises(CliRejected):
            cli_runner.open_console("claude", ["ok"], room, finder=lambda _n: None)
        with self.assertRaises(CliRejected):
            cli_runner.open_console("bash", ["ok"], room, finder=lambda _n: str(fake))
        with mock.patch.object(cli_runner.subprocess, "Popen") as popen, \
                mock.patch.object(cli_runner.shutil, "which", return_value="/usr/bin/x-terminal-emulator"), \
                mock.patch.object(cli_runner.os, "name", "posix"):
            cli_runner.open_console("claude", ww.args("claude", ww.NEW, None, "u-1"), room,
                                    finder=lambda _n: str(fake))
        argv = popen.call_args.args[0]
        self.assertEqual(argv[:3], ["/usr/bin/x-terminal-emulator", "-e", str(fake.resolve())])
        self.assertEqual(argv[3:], ["--session-id", "u-1", ww.PROMPT])
        self.assertEqual(popen.call_args.kwargs["cwd"], str(room))
        self.assertFalse(popen.call_args.kwargs["shell"])

    def test_no_tkinter_or_subprocess(self):
        for name in ("wake_wire", "wake_mitosis", "wake_cues", "task_detail"):
            tree = ast.parse((ROOT / "cli_avatars" / "app" / f"{name}.py").read_text(encoding="utf-8"))
            names = [a.name for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names]
            names += [n.module or "" for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)]
            self.assertFalse([n for n in names if n.split(".")[0] in ("tkinter", "subprocess")], name)


if __name__ == "__main__":
    unittest.main()
