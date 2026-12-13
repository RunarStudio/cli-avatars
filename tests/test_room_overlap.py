"""Room labels keep apart: nameplates, door signs and sprites of a crowded vault Dungeon never cover each other."""

from __future__ import annotations

import os
import subprocess  # noqa: TID251  # the whole Dungeon runs in a child, like test_vault_atelier
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.app import inside_roster, nameplates  # noqa: E402
from cli_avatars.app.room_floor import Floor, Plan  # noqa: E402
from cli_avatars.model.agent import AgentInfo  # noqa: E402


class BotRooms(unittest.TestCase):
    def test_a_bot_group_without_a_room_never_lands_in_a_corridor(self):
        floors = [Floor("Hall", 0, 0, 10, 8), Floor("~a", 10, 3, 4, 3, True), Floor("Den", 14, 0, 10, 8),
                  Floor("~b", 24, 3, 4, 3, True), Floor("Nook", 28, 0, 10, 8)]
        hall = inside_roster.Hall.__new__(inside_roster.Hall)
        hall._sent = {}
        hall._plan = ({"rooms": []}, Plan(floors, []))
        hall.plan = lambda: hall._plan[1]
        for n in range(40):
            agent = AgentInfo(f"bot:b{n}", f"B{n}", source="bot", project=f"group-{n}")
            hall.book = SimpleNamespace(app=SimpleNamespace(_inside={agent.agent_id: SimpleNamespace(agent=agent)}))
            self.assertIn(hall.room_of(agent.agent_id), ("Hall", "Den", "Nook"), agent.project)


class Crowd(unittest.TestCase):
    def test_a_plate_with_no_clear_spot_shrinks_to_its_name_then_hides(self):
        full, name = (nameplates.FULL, [(10, 10)], 60, 40), (nameplates.NAME, [(10, 20), (10, 310)], 60, 20)
        self.assertEqual(nameplates.fit([full, name], None, [(0, 0, 400, 300)]), (nameplates.NAME, (10, 310, 70, 330)))
        self.assertEqual(nameplates.fit([full, name], None, [(0, 0, 400, 400)]), (nameplates.HIDDEN, None))
        self.assertEqual(nameplates.fit([full, name], None, [(100, 0, 400, 400)]), (nameplates.FULL, (10, 10, 70, 50)))


class Floor8Bots(unittest.TestCase):
    def test_no_label_covers_another_label_or_a_sprite_it_does_not_belong_to(self):
        with tempfile.TemporaryDirectory() as tmp:
            env = {**os.environ, "TMPDIR": tmp}
            done = subprocess.run([sys.executable, str(ROOT / "tests" / "_room_overlap_probe.py"), str(ROOT)],
                                  capture_output=True, text=True, timeout=120, env=env)
        if done.returncode == 77:
            self.skipTest("no display")
        checks = [line for line in done.stdout.splitlines() if line.startswith(("ok ", "FAIL "))]
        self.assertEqual(done.returncode, 0, "\n".join(checks) + done.stderr[-800:])
        self.assertEqual(len(checks), 6, checks)


if __name__ == "__main__":
    unittest.main()
