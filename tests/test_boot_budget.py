"""SECOND-BRAIN.1 phase 8: the boot check's 5 s hard cap; a check still running then is ``timeout`` and the window
never waits. The window half runs in a child Tk process (no tkinter here)."""

from __future__ import annotations

import os
import subprocess  # noqa: TID251  # the Tk half runs as a child: the suite never imports tkinter in-process
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.bootcheck import BUDGET_S, BootRunner, Check  # noqa: E402


class BudgetTest(unittest.TestCase):
    def test_the_cap_is_five_seconds(self):
        self.assertEqual(BUDGET_S, 5.0)
        self.assertEqual(BootRunner([]).budget_s, 5.0)

    def test_a_hung_check_ends_as_timeout_at_the_cap(self):
        began = time.perf_counter()
        calls = []

        def clock():
            # after the start, time sits 4.8 s on: the hung check has 0.2 s of the 5 s cap left
            calls.append(1)
            return time.perf_counter() + (4.8 if len(calls) > 1 else 0.0)

        report = BootRunner([Check("hang", lambda: (time.sleep(30), ("ok", "late"))[1]),
                             Check("later", lambda: ("ok", "later"))], clock=clock).run()
        self.assertEqual([(c.status, c.detail) for c in report.checks], [("timeout", "timeout"), ("timeout", "budget")])
        self.assertGreaterEqual(report.total_ms, 5000.0)
        self.assertEqual(report.budget_ms, 5000.0)
        self.assertLess(time.perf_counter() - began, 2.0)

    def test_the_window_runs_while_a_check_hangs_and_shows_timeout_at_5_s(self):
        with tempfile.TemporaryDirectory() as work:
            result = subprocess.run([sys.executable, str(ROOT / "tests" / "_boot_budget_probe.py"), str(ROOT), work],
                                    capture_output=True, text=True, timeout=60, shell=False,
                                    env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"))
        if result.returncode == 77:
            self.skipTest("no display for Tk")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
