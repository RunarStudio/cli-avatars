"""MVP.5: session ↔ task links survive a restart; Wake resumes from them; the reader skips the link file. No Tk."""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cli_avatars.app import task_detail  # noqa: E402
from cli_avatars.app import wake_wire as ww  # noqa: E402
from vault import room_read, task_links  # noqa: E402

REL = "1-Projects/faro/tasks/pulir-lente.md"
NOTE = "---\ntitle: Pulir la lente\nstatus: todo\n---\n\n# Pulir la lente\n"
S1 = "11111111-aaaa-4bbb-8ccc-000000000001"
MIN = 60.0


class Opener:
    def __init__(self):
        self.calls = []

    def __call__(self, cli, args, cwd):
        self.calls.append((cli, list(args)))
        return self

    def poll(self):
        return None


class Persist(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        self.root = Path(tmp) / "vault"
        self.note = self.root / REL
        self.note.parent.mkdir(parents=True)
        self.note.write_text(NOTE, encoding="utf-8")

    def wake(self, links, now, opener, cli="claude"):
        return ww.wake(cli, rel=REL, title="Pulir la lente", note=self.note, links=links, now=now,
                       window_s=40 * MIN, opener=opener, flush=lambda: task_detail.CLEAN, new_id=lambda: S1)

    def test_link_round_trip_across_a_restart(self):
        first = ww.Links(self.root)
        self.assertEqual(self.wake(first, 1000.0, Opener()).action, ww.NEW)
        again = ww.Links(self.root)  # the app closed and opened again
        link = again.get(REL, "claude")
        self.assertEqual((link.session, link.at, link.proc), (S1, 1000.0, None))
        self.assertFalse(link.alive())
        self.assertEqual(task_links.get(self.root, REL, "claude")["session"], S1)

    def test_resume_after_restart_at_39_and_41_minutes(self):
        self.wake(ww.Links(self.root), 0.0, Opener())
        opener = Opener()
        out = self.wake(ww.Links(self.root), 39 * MIN, opener)
        self.assertEqual(out.action, ww.RESUME)
        self.assertEqual(opener.calls[0][1][:2], ["--resume", S1])
        self.assertEqual(task_links.get(self.root, REL, "claude")["at"], 39 * MIN)
        self.assertEqual(self.wake(ww.Links(self.root), 39 * MIN + 41 * MIN, Opener()).action, ww.NEW)

    def test_a_click_on_an_open_session_records_its_last_active_time(self):
        links = ww.Links(self.root)
        self.wake(links, 0.0, Opener())
        self.assertEqual(self.wake(links, 600.0, Opener()).action, ww.OPEN)
        self.assertEqual(task_links.get(self.root, REL, "claude")["at"], 600.0)

    def test_a_broken_or_foreign_file_is_no_links_and_never_crashes(self):
        path = task_links.path(self.root)
        path.parent.mkdir(parents=True)
        for junk in ("{not json", '{"links": 3}', json.dumps({"links": [{"rel": "x", "cli": "bash", "session": "s",
                                                                         "at": 1}, {"rel": REL}]})):
            path.write_text(junk, encoding="utf-8")
            self.assertEqual(task_links.load(self.root), [])
            self.assertIsNone(ww.Links(self.root).get(REL, "claude"))
        self.assertEqual(self.wake(ww.Links(self.root), 5.0, Opener()).action, ww.NEW)
        self.assertEqual(len(task_links.load(self.root)), 1)

    def test_two_writers_keep_both_links(self):
        task_links.put(self.root, REL, "claude", S1, 1.0)
        task_links.put(self.root, "2-Areas/huerto/tasks/regar.md", "cursor", "otra-sesion", 2.0)
        task_links.put(self.root, REL, "claude", S1, 3.0)
        rows = task_links.load(self.root)
        self.assertEqual(len(rows), 2)
        self.assertEqual([r["at"] for r in task_links.mine(self.root, S1)], [3.0])
        task_links.drop(self.root, REL)
        self.assertEqual([r["cli"] for r in task_links.load(self.root)], ["cursor"])
        with self.assertRaises(ValueError):
            task_links.put(self.root, REL, "claude", "no spaces allowed", 1.0)

    def test_the_reader_skips_the_link_file(self):
        task_links.put(self.root, REL, "claude", S1, 1.0)
        rels = [room.rel for room in room_read.rooms(self.root)]
        self.assertEqual(rels, [REL])
        self.assertIsNone(room_read.room(self.root, task_links.NAME))

    def test_the_panel_line_says_resume_or_stale(self):
        links = ww.Links(self.root)
        self.assertEqual(ww.linked(links, REL, 0.0, 40 * MIN), "")
        task_links.put(self.root, REL, "claude", S1, 0.0)
        fresh = ww.linked(ww.Links(self.root), REL, 12 * MIN, 40 * MIN)
        self.assertIn("Claude", fresh)
        self.assertIn("12 min", fresh)
        self.assertIn("reanuda", fresh)
        stale = ww.linked(ww.Links(self.root), REL, 3 * 3600.0, 40 * MIN)
        self.assertIn("caducado", stale)
        self.assertIn("nuevo", stale)

    def test_the_handover_names_the_session_for_the_mcp_verbs(self):
        self.wake(ww.Links(self.root), 0.0, Opener())
        text = (self.note.with_suffix("") / ww.HANDOVER).read_text(encoding="utf-8")
        self.assertIn(S1, text)
        self.assertIn("tasks_mine", text)
        self.assertIn("task_hand_over", text)


if __name__ == "__main__":
    unittest.main()
