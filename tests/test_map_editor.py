"""DUNGEON-MAP.6: the map editor: drag rooms (a project with its tasks, a task alone), the ghost refuses an overlap or
out of bounds, reset a room or the layout, undo the last change; corridors carry a few kit props, seeded by room ids.
No Tk in-process: the drag in the open app runs in ``_map_editor_probe.py``."""

from __future__ import annotations

import json
import os
import shutil
import subprocess  # noqa: TID251  # the Tk drag probe runs in a child
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tests"))
sys.path.insert(0, str(ROOT / "tools"))

from cli_avatars.app import map_edit, map_editor, map_file, map_props, vault_atelier  # noqa: E402
from cli_avatars.app import room_place as rp  # noqa: E402
from cli_avatars.app.room_floor import Plan  # noqa: E402
from test_map_edit import _free, _note, _rooms  # noqa: E402
from vault import layout as vault_layout  # noqa: E402


def _centre(room: dict) -> tuple[float, float]:
    (u, v), (w, h) = room["position"], room["tiles"]
    return (u + w / 2.0, v + h / 2.0)


class _Editor(unittest.TestCase):
    def setUp(self):
        self.temp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.temp, True)
        self.addCleanup(rp.configure, None)
        self.root = self.temp / "vault"
        vault_layout.create(self.root)
        _note(self.root, "1-Projects/faro", "plan", "Plan", body="x" * 1500)
        _note(self.root, "1-Projects/faro", "step", "Step")
        self.editor = map_editor.Editor(self.root)

    def file(self) -> bytes | None:
        path = self.root / map_file.PATH
        return path.read_bytes() if path.is_file() else None

    def drag(self, rid: str, to) -> dict | None:
        """Press on ``rid``'s middle, drag so its corner lands on ``to``, drop."""
        room = _rooms(self.root)[rid]
        u, v = _centre(room)
        self.assertTrue(self.editor.press(u, v), rid)
        self.editor.move(u + to[0] - room["position"][0], v + to[1] - room["position"][1])
        return self.editor.drop()


class DragTest(_Editor):
    def test_dragging_a_task_writes_its_override_and_its_corridor_follows(self):
        self.editor.toggle(True)
        before = _rooms(self.root)
        spot = _free(self.root, "task:step")
        got = self.drag("task:step", spot)
        self.assertTrue(got["ok"], got)
        saved = json.loads(self.file())
        self.assertEqual(saved["rooms"], {"task:step": {"at": spot}})
        after = _rooms(self.root)
        self.assertEqual(after["task:step"]["position"], spot)
        self.assertEqual(after["task:step"]["parent"], "project:faro")
        self.assertNotEqual(after["task:step"]["hall"], before["task:step"]["hall"])
        self.assertIn("task:step", [d["to"] for d in after["project:faro"]["doors"]])
        self.assertEqual(after["task:plan"]["position"], before["task:plan"]["position"])

    def test_dragging_a_project_takes_its_tasks_by_the_same_step(self):
        self.editor.toggle(True)
        before = _rooms(self.root)
        u, v = before["project:faro"]["position"]
        got = self.drag("project:faro", [u + 8, v])
        self.assertTrue(got["ok"], got)
        after = _rooms(self.root)
        for rid in ("project:faro", "task:plan", "task:step"):
            self.assertEqual(after[rid]["position"], [before[rid]["position"][0] + 8, before[rid]["position"][1]], rid)
        ghost = [rect for rect, _ok in self.editor.ghost]
        self.assertEqual(ghost, [])

    def test_the_ghost_shows_every_moving_room_and_is_red_where_the_drop_is_refused(self):
        self.editor.toggle(True)
        rooms = _rooms(self.root)
        u, v = _centre(rooms["project:faro"])
        self.assertTrue(self.editor.press(u, v))
        self.editor.move(u + 8, v)
        self.assertEqual(len(self.editor.ghost), 3)
        self.assertTrue(all(ok for _rect, ok in self.editor.ghost))
        self.editor.cancel()
        su, sv = _centre(rooms["task:step"])
        self.assertTrue(self.editor.press(su, sv))
        pu, pv = _centre(rooms["project:faro"])
        self.editor.move(pu, pv)
        self.assertEqual(len(self.editor.ghost), 1)
        self.assertFalse(self.editor.ghost[0][1])
        self.assertTrue(self.editor.why)

    def test_the_rested_check_turns_the_ghost_red_where_no_corridor_reaches_and_writes_nothing(self):
        self.editor.toggle(True)
        su, sv = _centre(_rooms(self.root)["task:step"])
        for du, dv in sorted(((du, dv) for du in range(-20, 21) for dv in range(-20, 21)), key=lambda s: (abs(s[0]) + abs(s[1]), s)):
            self.assertTrue(self.editor.press(su, sv))
            self.editor.move(su + du, sv + dv)
            quick = not self.editor.why
            self.editor.check()
            if quick and self.editor.why:
                break
        else:
            self.fail("no spot the quick check passes and the corridor refuses")
        self.assertFalse(self.editor.ghost[0][1])
        self.assertIn("corridor", self.editor.why)
        self.assertFalse(self.editor.drop()["ok"])
        self.assertIsNone(self.file())

    def test_a_drop_on_another_room_or_out_of_bounds_is_refused_and_the_file_is_untouched(self):
        self.editor.toggle(True)
        rooms = _rooms(self.root)
        got = self.drag("task:step", rooms["project:faro"]["position"])
        self.assertFalse(got["ok"])
        self.assertIn("overlaps", got["why"])
        self.assertIsNone(self.file())
        got = self.drag("task:step", [map_file.REACH + 5, 0])
        self.assertFalse(got["ok"])
        self.assertIn("out of bounds", got["why"])
        self.assertIsNone(self.file())
        self.assertEqual(_rooms(self.root), rooms)

    def test_a_press_off_any_room_or_on_the_atelier_starts_no_drag(self):
        self.editor.toggle(True)
        self.assertFalse(self.editor.press(-50.0, -50.0))
        self.assertFalse(self.editor.press(5.0, 4.0))
        self.assertIsNone(self.editor.drop())


class ChainTest(_Editor):
    def test_a_project_takes_only_its_tasks_not_the_next_project_on_the_axis(self):
        _note(self.root, "1-Projects/mar", "wave", "Wave")
        self.editor.toggle(True)
        before = _rooms(self.root)
        self.assertEqual(before["project:mar"]["parent"], "project:faro")
        u, v = before["project:faro"]["position"]
        self.assertTrue(self.editor.press(*_centre(before["project:faro"])))
        cu, cv = _centre(before["project:faro"])
        self.editor.move(cu + 6, cv + 6)
        self.assertEqual(len(self.editor.ghost), 3)
        self.editor.cancel()
        got = map_edit.move(self.root, "project:faro", [u + 6, v + 6])
        self.assertTrue(got["ok"], got)
        self.assertEqual(sorted(got["moved"]), ["project:faro", "task:plan", "task:step"])
        self.assertNotIn("project:mar", json.loads(self.file())["rooms"])


class ResetUndoTest(_Editor):
    def test_reset_room_puts_it_back_where_the_placer_would(self):
        self.editor.toggle(True)
        before = _rooms(self.root)
        self.assertTrue(self.drag("task:step", _free(self.root, "task:step"))["ok"])
        got = self.editor.reset_room("task:step")
        self.assertTrue(got["ok"], got)
        self.assertEqual(json.loads(self.file())["rooms"], {})
        self.assertEqual(_rooms(self.root)["task:step"]["position"], before["task:step"]["position"])

    def test_reset_layout_clears_every_override_and_undo_brings_the_last_change_back(self):
        self.editor.toggle(True)
        before = _rooms(self.root)
        u, v = before["project:faro"]["position"]
        self.assertTrue(self.drag("project:faro", [u + 8, v])["ok"])
        moved = json.loads(self.file())["rooms"]
        self.assertTrue(self.editor.reset_layout()["ok"])
        self.assertEqual(json.loads(self.file())["rooms"], {})
        self.assertEqual(_rooms(self.root)["project:faro"]["position"], [u, v])
        self.assertTrue(self.editor.undo()["ok"])
        self.assertEqual(json.loads(self.file())["rooms"], moved)
        self.assertEqual(_rooms(self.root)["project:faro"]["position"], [u + 8, v])
        self.assertTrue(self.editor.undo()["ok"])
        self.assertEqual(json.loads(self.file())["rooms"], {})
        self.assertFalse(self.editor.undo()["ok"])

    def test_a_refused_drop_leaves_nothing_to_undo(self):
        self.editor.toggle(True)
        self.assertFalse(self.drag("task:step", _rooms(self.root)["project:faro"]["position"])["ok"])
        self.assertFalse(self.editor.can_undo)
        self.assertFalse(self.editor.undo()["ok"])
        self.assertIsNone(self.file())


class OffTest(_Editor):
    def test_editor_off_takes_no_press_and_writes_nothing(self):
        rooms = _rooms(self.root)
        self.assertFalse(self.editor.on)
        self.assertFalse(self.editor.press(*_centre(rooms["task:step"])))
        self.editor.move(0.0, 0.0)
        self.assertIsNone(self.editor.drop())
        self.assertEqual(self.editor.ghost, [])
        self.assertIsNone(self.file())

    def test_toggle_off_drops_a_drag_in_progress(self):
        self.editor.toggle(True)
        rooms = _rooms(self.root)
        self.assertTrue(self.editor.press(*_centre(rooms["task:step"])))
        self.editor.toggle(False)
        self.assertEqual(self.editor.ghost, [])
        self.assertIsNone(self.editor.drop())
        self.assertIsNone(self.file())


class CorridorPropsTest(_Editor):
    def built(self) -> dict:
        tasks, projects = vault_atelier.read(self.root)
        plan = map_file.read(self.root)
        spots = vault_atelier.lay(tasks, projects, plan)
        return vault_atelier.layout(tasks, spots, projects, vault_atelier.task_sizes(plan))

    def props(self, built: dict) -> dict:
        out = {}
        for room in built["rooms"]:
            if room.get("corridor"):
                cells = [(p["piece"], tuple(p["at"])) for p in room["structure"]
                         if p["piece"] in map_props.PIECES]
                out[room.get("link") or room["name"], tuple(room["origin"])] = cells
        return out

    def test_corridor_props_are_kit_pieces_seeded_by_room_ids_and_stay_put(self):
        for n in range(6):
            _note(self.root, "1-Projects/faro", f"far-{n}", f"Far {n}")
        first, again = self.built(), self.built()
        self.assertEqual(self.props(first), self.props(again))
        self.assertTrue(any(self.props(first).values()), "no corridor got a prop")
        tree = [r for r in first["rooms"] if r.get("corridor") and str(r["name"]).startswith(("~task-", "~project-"))]
        self.assertTrue(tree and all(r.get("link") for r in tree))
        self.assertTrue(set(map_props.PIECES) <= set(map_props.kit_pieces()))
        self.assertEqual(map_props.seed("task:far-1", 0), map_props.seed("task:far-1", 0))
        self.assertNotEqual(map_props.seed("task:far-1", 0), map_props.seed("task:far-2", 0))

    def test_every_room_and_corridor_of_the_map_has_its_own_name(self):
        _note(self.root, "1-Projects/mar", "wave", "Wave")
        names = [r["name"] for r in self.built()["rooms"]]
        self.assertEqual(len(names), len(set(names)), sorted(n for n in names if names.count(n) > 1))

    def test_corridor_props_never_sit_on_a_door_or_a_walked_tile(self):
        for n in range(6):
            _note(self.root, "1-Projects/faro", f"far-{n}", f"Far {n}")
        built = self.built()
        plan = Plan.from_layout(built)
        doors = {(int(p[0]), int(p[1])) for d in plan.doors for p in d.path}
        checked = 0
        for room in built["rooms"]:
            if not room.get("corridor"):
                continue
            u0, v0 = room["origin"]
            walked = map_props.walked(plan, room["name"])
            for piece in room["structure"]:
                if piece["piece"] not in map_props.PIECES:
                    continue
                cell = (u0 + piece["at"][0], v0 + piece["at"][1])
                checked += 1
                self.assertNotIn(cell, walked, room["name"])
                self.assertFalse(any(abs(cell[0] - d[0]) + abs(cell[1] - d[1]) <= 1 for d in doors), cell)
                self.assertTrue(plan.floor(room["name"]).covers(cell[0] + 0.5, cell[1] + 0.5))
        self.assertGreater(checked, 0)

    def test_dropping_a_room_keeps_the_props_of_every_corridor_it_did_not_touch(self):
        for n in range(6):
            _note(self.root, "1-Projects/faro", f"far-{n}", f"Far {n}")
        before = self.props(self.built())
        self.editor.toggle(True)
        self.assertTrue(self.drag("task:step", _free(self.root, "task:step"))["ok"])
        after = self.props(self.built())
        kept = {k: v for k, v in before.items() if k in after and k[0] != "task:step"}
        self.assertTrue(kept)
        self.assertEqual({k: after[k] for k in kept}, kept)


def _eager_candidates(c, size, axis, longest):
    """The placer's candidate list before DUNGEON-MAP.6 (all at once): the order the lazy one keeps."""
    room_along, room_across = (size[0], size[1]) if axis == 0 else (size[1], size[0])
    wide, shortest = rp.RULES.width, rp.RULES.min_len
    found = []
    for run in range(shortest, longest + 1):
        for b0 in range(c - room_across + 1, c):
            shift = abs(b0 - (c - room_across // 2))
            found.append(((run, 0, shift), [(run, c - 1, wide), (room_along, b0, room_across)], [c, c]))
    runs = [0, *range(shortest, longest + 1)] if rp.RULES.allow_jog else []
    for first in runs:
        for last in runs:
            for c2 in range(c - longest, c + longest + 1):
                length = first + wide + last + abs(c2 - c)
                if c2 == c or not shortest <= length <= longest:
                    continue
                pieces = [(first, c - 1, wide)] if first else []
                pieces.append((wide, min(c, c2) - 1, abs(c2 - c) + wide))
                if last:
                    pieces.append((last, c2 - 1, wide))
                pieces.append((room_along, c2 - room_across // 2, room_across))
                found.append(((length, 1, abs(c2 - c)), pieces, [c] * (1 + bool(first)) + [c2] * (1 + bool(last))))
    found.sort(key=lambda row: row[0])
    return found


class PlacerSpeedTest(unittest.TestCase):
    def setUp(self):
        self.addCleanup(rp.configure, None)

    def test_corridor_candidates_come_one_length_at_a_time_in_the_same_order(self):
        for rules in (rp.Corridors(), rp.Corridors(width=5, min_len=4, allow_jog=True),
                      rp.Corridors(allow_jog=False)):
            rp.configure(rules)
            for c, size, axis, longest in ((5, (10, 8), 0, 12), (3, (8, 6), 1, 14), (9, (18, 12), 0, 24)):
                self.assertEqual(list(rp._candidates(c, size, axis, longest)),
                                 _eager_candidates(c, size, axis, longest), (rules, c, size, axis, longest))

    def test_a_crowded_tree_lays_in_well_under_a_few_seconds(self):
        temp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, temp, True)
        root = temp / "vault"
        vault_layout.create(root)
        for n in range(30):
            _note(root, f"1-Projects/p{n % 4}", f"t{n}", f"T {n}", body="x" * (n * 150))
        tasks, projects = vault_atelier.read(root)
        start = time.perf_counter()
        spots = vault_atelier.lay(tasks, projects)
        self.assertLess(time.perf_counter() - start, 5.0)  # 32 s before: every jog of a 100-tile corridor, built
        self.assertEqual(len(spots), 35)


class DragProbeTest(unittest.TestCase):
    def test_the_open_app_drags_a_room_under_the_editor_and_not_without_it(self):
        with tempfile.TemporaryDirectory() as tmp:
            env = dict(os.environ, CLI_AVATARS_DATA_DIR=str(Path(tmp) / "appdata"), HOME=str(Path(tmp) / "home"))
            result = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_map_editor_probe.py"), str(ROOT), str(Path(tmp) / "w")],
                capture_output=True, text=True, timeout=110, env=env,
            )
        if result.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr[-3000:])
        self.assertTrue(result.stdout.rstrip().endswith("done"), result.stdout)


if __name__ == "__main__":
    unittest.main()
