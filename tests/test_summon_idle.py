"""SUMMON: the Throne tab's Summon plate writes to the canvas only when the plate really changes.

Made-up data only; the Tk part runs in a child (``_summon_idle_probe.py``), like the other pane probes.
"""

import subprocess  # noqa: TID251  # the Tk probe runs in a child, like test_room_pane
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHECKS = ("room drawn", "plate shown at the foot of the hall", "idle ticks write nothing",
          "the live tab writes nothing while idle", "a resize moves the plate once",
          "an item drawn over the plate raises it once", "a new note is placed under the plate once",
          "an open main hides the plate once", "an ended main shows it again once", "a hidden tab writes nothing",
          "back on the tab the plate stays at the foot")


class Tab(unittest.TestCase):
    def test_summon_plate_writes_only_on_change(self):
        with tempfile.TemporaryDirectory() as tmp:
            proc = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_summon_idle_probe.py"), str(ROOT), tmp],
                cwd=ROOT, capture_output=True, text=True, timeout=120, shell=False,
            )
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for name in CHECKS:
            self.assertIn(f"ok {name}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
