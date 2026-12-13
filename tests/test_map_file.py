"""DUNGEON-MAP.1: ``.dungeon/map.json``'s corridor rules feed ``room_place``; defaults draw as before. No Tk."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.app import forge, map_file, vault_atelier  # noqa: E402
from cli_avatars.app import room_place as rp  # noqa: E402

DEFAULTS = {"width": 3, "min_len": 3, "max_len": {"project": 12, "task": 12}, "room_gap": 0, "allow_jog": True,
            "auto_reflow": False}
ANCHOR = (0, 0, 10, 8)
BLOCKER = (14, 3, 30, 4)
CASES = [("e7", (6, 6), [ANCHOR]), ("e4", (6, 6), [ANCHOR, BLOCKER]), ("s5", (10, 8), [ANCHOR]),
         ("w4", (4, 4), [ANCHOR, (-20, -20, 3, 60)]), ("n1", (6, 6), [ANCHOR])]


def _vault(body=None) -> Path:
    root = Path(tempfile.mkdtemp())
    (root / ".dungeon").mkdir()
    if body is not None:
        text = body if isinstance(body, str) else json.dumps(body)
        (root / ".dungeon" / "map.json").write_text(text, encoding="utf-8")
    return root


def _rules(body):
    return map_file.load(_vault(body))


class Rules(unittest.TestCase):
    def tearDown(self):
        rp.configure(None)

    def test_defaults_are_todays_constants(self):
        rules = rp.Corridors()
        self.assertEqual((rules.width, rules.min_len, rules.max_for("project"), rules.max_for("task")),
                         (rp.WIDE, rp.MIN_RUN, rp.MAX_CORRIDOR, rp.MAX_CORRIDOR))
        self.assertEqual((rules.room_gap, rules.allow_jog, rules.auto_reflow), (0, True, False))

    def test_no_file_and_a_defaults_only_file_place_the_same(self):
        self.assertEqual(map_file.load(_vault()), rp.Corridors())
        self.assertEqual(_rules({"schema_version": 1, "corridors": DEFAULTS}), rp.Corridors())
        before = [rp.place(ANCHOR, p, s, t) for p, s, t in CASES]
        rp.configure(_rules({"schema_version": 1, "corridors": DEFAULTS}))
        self.assertEqual([rp.place(ANCHOR, p, s, t) for p, s, t in CASES], before)
        self.assertTrue(all(before))

    def test_a_partial_file_keeps_defaults_for_the_rest_with_one_log_line(self):
        with self.assertLogs("cli_avatars.map", "WARNING") as logs:
            rules = _rules({"schema_version": 1, "corridors": {"width": 5, "max_len": {"project": 18}}})
        self.assertEqual(len(logs.records), 1)
        self.assertEqual((rules.width, rules.max_for("project"), rules.max_for("task")), (5, 18, 12))
        self.assertEqual((rules.min_len, rules.room_gap, rules.allow_jog), (3, 0, True))

    def test_bad_values_fall_back_per_key_with_one_log_line(self):
        body = {"corridors": {"width": 2, "min_len": "long", "max_len": {"project": 1, "task": 16}, "room_gap": -1,
                              "allow_jog": "no", "auto_reflow": True}}
        with self.assertLogs("cli_avatars.map", "WARNING") as logs:
            rules = _rules(body)
        self.assertEqual(len(logs.records), 1)
        self.assertEqual(rules, rp.Corridors(max_task=16, auto_reflow=True))

    def test_a_broken_or_odd_file_never_crashes(self):
        for body in ("{not json", "[]", "null", json.dumps({"corridors": [1, 2]}), "\x00"):
            with self.assertLogs("cli_avatars.map", "WARNING") as logs:
                self.assertEqual(_rules(body), rp.Corridors(), body)
            self.assertEqual(len(logs.records), 1, body)

    def test_one_number_sets_both_levels_and_rooms_is_left_for_later(self):
        rules = _rules({"schema_version": 1, "corridors": {**DEFAULTS, "max_len": 18}, "rooms": []})
        self.assertEqual((rules.max_for("project"), rules.max_for("task")), (18, 18))


class Placing(unittest.TestCase):
    def tearDown(self):
        rp.configure(None)

    def test_width_makes_every_corridor_that_wide(self):
        rp.configure(rp.Corridors(width=5))
        found = rp.place(ANCHOR, "e4", (6, 6), [ANCHOR])
        self.assertEqual(found.corridors[0][3], 5)

    def test_min_len_lengthens_the_shortest_run(self):
        rp.configure(rp.Corridors(min_len=6))
        found = rp.place(ANCHOR, "e7", (6, 6), [ANCHOR])
        self.assertEqual(found.corridors[0][2], 6)

    def test_max_len_per_level(self):
        walls = [ANCHOR, (10, -40, 14, 43), (10, 6, 14, 40)]
        rp.configure(rp.Corridors(max_project=18))
        self.assertIsNone(rp.place(ANCHOR, "e4", (6, 6), walls))
        self.assertIsNotNone(rp.place(ANCHOR, "e4", (6, 6), walls, level="project"))

    def test_no_jog_when_jogs_are_off(self):
        self.assertTrue(any(c[3] > rp.WIDE for c in rp.place(ANCHOR, "e4", (6, 6), [ANCHOR, BLOCKER]).corridors))
        rp.configure(rp.Corridors(allow_jog=False))
        found = rp.place(ANCHOR, "e4", (6, 6), [ANCHOR, BLOCKER])
        self.assertTrue(found is None or len(found.corridors) == 1, found)

    def test_room_gap_keeps_the_new_room_clear_of_others(self):
        other = (13, 0, 3, 3)
        rp.configure(rp.Corridors(room_gap=2))
        found = rp.place(ANCHOR, "e7", (6, 6), [ANCHOR, other])
        u, v, w, h = found.room
        self.assertFalse(rp.overlaps((u - 2, v - 2, w + 4, h + 4), other), found)


class VaultLoad(unittest.TestCase):
    def tearDown(self):
        rp.configure(None)

    def test_the_vault_load_reads_map_json_and_the_forge_hall_follows_it(self):
        plain = forge.room(vault_atelier.layout())
        root = _vault({"schema_version": 1, "corridors": {**DEFAULTS, "width": 5}})
        app = SimpleNamespace(config={"vault": {"root": str(root)}})
        self.assertTrue(vault_atelier.install(app))
        self.assertEqual(rp.RULES.width, 5)
        halls = [r for r in app._session_rooms.layout(0.0)["rooms"] if r.get("corridor") and "forge" in r.get("build", "")]
        self.assertTrue(halls)
        self.assertIn(5, halls[0]["size"])
        self.assertIsNotNone(plain)
