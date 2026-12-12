"""T2557: the start card fits a small Dungeon; its ✕ and Close stay on screen. Tk runs in a child process."""

import os
import subprocess  # noqa: TID251  # the Tk probe runs in a child, like test_start_setup_ui
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class StartCardFitTest(unittest.TestCase):
    def test_close_stays_reachable_on_a_small_dungeon(self):
        with tempfile.TemporaryDirectory() as tmp:
            empty = Path(tmp) / "empty-path"
            empty.mkdir()
            env = dict(os.environ, CLI_AVATARS_DATA_DIR=str(Path(tmp) / "appdata"), PATH=str(empty))
            result = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_start_card_fit_probe.py"), str(ROOT), str(Path(tmp) / "w")],
                capture_output=True, text=True, timeout=120, env=env,
            )
        if result.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertTrue(result.stdout.rstrip().endswith("done"), result.stdout)


if __name__ == "__main__":
    unittest.main()
