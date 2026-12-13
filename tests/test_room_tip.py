"""NO-FLOAT: no floating boxes on the Dungeon floor; a room or avatar hover shows one tip with what they held."""

import subprocess  # noqa: TID251  # the Tk floor runs in a child, like test_door_plaque
import sys
import tempfile
import unittest
from pathlib import Path

from cli_avatars.app import room_tip


class Lines(unittest.TestCase):
    def test_sign_model_counts_and_repos_in_one_tip(self):
        lines = room_tip.room_lines("Glass Orchard", ("glass-orchard", "Paint the pebble 12", "on track"),
                                    "CLAUDE · MODEL ?", {"agents": 2, "decisions": 1}, ["lantern-forge"])
        self.assertEqual(lines[:4], ["glass-orchard", "Paint the pebble 12", "on track", "CLAUDE · MODEL ?"])
        self.assertIn("1 decision waits on you", lines)
        self.assertIn("repo: lantern-forge", lines)

    def test_an_empty_note_leaves_no_blank_line(self):
        lines = room_tip.room_lines("Forge", ("forge", "no card in doing", ""), "OPUS · HIGH", {}, [])
        self.assertEqual(lines[:3], ["forge", "no card in doing", "OPUS · HIGH"])

    def test_a_room_without_a_session_keeps_its_name_and_counts(self):
        lines = room_tip.room_lines("Apothecary", None, "", {}, [])
        self.assertEqual(lines[0], "Apothecary")
        self.assertIn("no decision waits", lines)
        self.assertFalse([t for t in lines if t.startswith("repo")])

    def test_the_tip_is_a_parchment(self):
        image = room_tip.tip_image(["Apothecary", "0 orchestrators"], False, 2)
        self.assertGreater(image.width, 40)
        self.assertEqual(image.getpixel((image.width // 2, image.height // 2))[:3], (0xEA, 0xD9, 0xB0))


class Desktop(unittest.TestCase):
    def test_no_floating_boxes_and_hover_shows_the_room(self):
        root = Path(__file__).resolve().parent.parent
        with tempfile.TemporaryDirectory() as data:
            proc = subprocess.run([sys.executable, str(root / "tests" / "_room_tip_probe.py"), str(root), data],
                                  cwd=root, capture_output=True, text=True, timeout=120, shell=False)
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for name in ("no floating boxes", "titles stay", "no tip at rest", "hover room shows",
                     "tip says the sign and counts", "tip on top", "steady", "in place", "hover avatar shows its room",
                     "off the rooms hides", "no new toplevel", "no sound"):
            self.assertIn(f"ok {name}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
