"""SLEEPINGBOTS: bots idle past ``bots.hide_after_hours`` sit in one "Sleeping (N)" row of the Bots dock; the row
toggles them and saves ``bots.show_sleeping``; the dock signature changes only when a bot enters or leaves the
row, so the tick repaints then and never while nothing changes. Made-up roster; Tk runs in a child."""

import json
import subprocess  # noqa: TID251  # the Tk dock runs in a child, like test_bot_dots
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from bots.service import BotService  # noqa: E402
from bots.status_source import SourceConfig  # noqa: E402

T0 = datetime(2031, 4, 9, 8, 0, tzinfo=timezone.utc).timestamp()
HOUR = 3600.0


def _no_git(*_args):
    return 1


class SleepingSignature(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        root = Path(self._tmp.name)
        (root / "bots").mkdir()
        (root / "bots" / "roster.json").write_text(json.dumps({"schema_version": 1, "groups": [
            {"id": "pond", "name": "Pond", "collapsed": False, "order": 0, "show_in_dungeon": True}],
            "bots": [{"id": "reed-count", "name": "Reed Count", "emoji": "", "group_id": "pond", "skin": "amongo"},
                     {"id": "frog-log", "name": "Frog Log", "emoji": "", "group_id": "pond", "skin": "amongo"}]}),
            encoding="utf-8")
        self.status = root / "bots" / "local" / "status"
        self.status.mkdir(parents=True)
        self.service = BotService(root, runner=_no_git)
        self.service.save_source(SourceConfig(kind="folder", folder="local"))

    def tearDown(self):
        self._tmp.cleanup()

    def write(self, slug, at):
        stamp = datetime.fromtimestamp(at, timezone.utc).isoformat().replace("+00:00", "Z")
        (self.status / f"{slug}.json").write_text(json.dumps(
            {"schema_version": 1, "bot": slug, "state": "busy", "line": "counting reeds", "updated_at": stamp}),
            encoding="utf-8")

    def sig(self, now):
        self.service.poll(now)
        return self.service.signature()

    def test_an_active_bot_crossing_the_threshold_changes_the_signature_once(self):
        self.write("reed-count", T0)
        self.write("frog-log", T0)
        awake = self.sig(T0 + 3 * HOUR - 120)
        self.assertEqual(self.sig(T0 + 3 * HOUR - 60), awake)
        asleep = self.sig(T0 + 3 * HOUR + 60)
        self.assertNotEqual(asleep, awake)
        self.assertEqual(self.sig(T0 + 3 * HOUR + 120), asleep)

    def test_a_sleeping_bot_whose_status_updates_leaves_the_row(self):
        self.write("reed-count", T0)
        self.write("frog-log", T0)
        asleep = self.sig(T0 + 4 * HOUR)
        self.write("reed-count", T0 + 4 * HOUR + 30)
        self.assertNotEqual(self.sig(T0 + 4 * HOUR + 60), asleep)

    def test_idle_polls_keep_the_signature_so_the_dock_writes_nothing(self):
        self.write("reed-count", T0)
        self.write("frog-log", T0 + 2 * HOUR)
        first = self.sig(T0 + 3 * HOUR + 60)
        repaints = sum(self.sig(T0 + 3 * HOUR + 60 + step) != first for step in range(1, 31))
        self.assertEqual(repaints, 0)


class SleepingRow(unittest.TestCase):
    def test_sleeping_row_counts_toggles_and_saves(self):
        with tempfile.TemporaryDirectory() as tmp:
            proc = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_bots_sleeping_probe.py"), str(ROOT), tmp],
                cwd=ROOT, capture_output=True, text=True, timeout=120, shell=False,
            )
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for check in ("one row counts the sleeping bots", "sleeping bots are not listed one by one",
                      "click shows them and saves", "click again hides them and saves", "no sleeping bots no row"):
            self.assertIn(f"ok {check}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
