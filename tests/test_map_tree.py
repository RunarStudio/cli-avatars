"""DUNGEON-MAP.3: projects are XL rooms off the Atelier, their tasks hang off them, L tasks carry their subtasks,
loose tasks fill the gaps; one placer, no overlaps, same input same map; a vault with no projects draws as before. No Tk."""

from __future__ import annotations

import hashlib
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.app import dungeon_rooms, map_place, map_props, map_tree, vault_atelier  # noqa: E402
from cli_avatars.app import room_place as rp  # noqa: E402

ATELIER = (0, 0, *vault_atelier.SIZE)
TODAY_12 = "fe477ebeaa5da4e9d44b2350addc6ab7005246a70d65734e75b1852b041938b3"  # T2572's map of 12 loose tasks
PROJECTS = ("faro", "huerto", "molino", "puente", "taller")


def _big() -> list:
    """5 projects, 30 tasks in them (L tasks with subtasks), 10 loose: the T2569 mockup volume."""
    tasks = []
    for p, project in enumerate(PROJECTS):
        tasks.append(map_tree.Task(f"{project} plan", f"{project}-plan", project, "", 5000))
        for n in range(3):
            tasks.append(map_tree.Task(f"{project} {n}", f"{project}-{n}", project, "", (300, 1500, 600)[n]))
        tasks.append(map_tree.Task(f"{project} sub a", f"{project}-sub-a", project, f"{project}-plan", 200))
        tasks.append(map_tree.Task(f"{project} sub b", f"{project}-sub-b", project, f"{project}-plan", 1200))
    tasks += [map_tree.Task(f"Loose {n}", f"loose-{n}", "", "", 300 * n) for n in range(10)]
    return tasks


def _rects(spots: dict) -> list:
    out = [ATELIER]
    for spot in spots.values():
        out += [spot.placed.room, *spot.placed.corridors]
    return out


def _touch(a, b) -> bool:
    """Side by side along a shared edge."""
    along_u = a[0] + a[2] == b[0] or b[0] + b[2] == a[0]
    along_v = a[1] + a[3] == b[1] or b[1] + b[3] == a[1]
    cross_u = a[0] < b[0] + b[2] and b[0] < a[0] + a[2]
    cross_v = a[1] < b[1] + b[3] and b[1] < a[1] + a[3]
    return (along_u and cross_v) or (along_v and cross_u)


def _lay(tasks):
    wants = vault_atelier.wants(tasks, PROJECTS)
    return wants, map_place.lay(ATELIER, wants, reserved=[vault_atelier.TITLE])


def _vault() -> Path:
    from vault import layout as vault_layout

    root = Path(tempfile.mkdtemp())
    vault_layout.create(root)
    return root


def _note(root: Path, folder: str, slug: str, title: str, extra: str = "", body: str = "") -> None:
    path = root / folder / "tasks" / f"{slug}.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f"---\ntitle: {title}\nstatus: doing\n{extra}---\n{body}", encoding="utf-8")


class Size(unittest.TestCase):
    def test_a_task_is_s_m_or_l_by_its_note_size(self):
        self.assertEqual([map_tree.size(n) for n in (0, 1023, 1024, 3071, 3072, 90000)], list("SSMMLL"))


class Tree(unittest.TestCase):
    def tearDown(self):
        rp.configure(None)

    def test_the_mockup_volume_lays_as_a_tree_with_no_overlap(self):
        wants, spots = _lay(_big())
        self.assertEqual(len(spots), 1 + 5 + 30 + 10)
        rects = _rects(spots) + [vault_atelier.TITLE]
        for i, a in enumerate(rects):
            for b in rects[i + 1:]:
                self.assertFalse(rp.overlaps(a, b), (a, b))
        keys = {map_tree.PROJECT + p for p in PROJECTS}
        for want in wants:
            spot = spots[want.key]
            if want.level == "project":
                self.assertIn(spot.at, {map_place.ROOT} | keys, want.key)
                self.assertEqual(spot.placed.room[2:], map_tree.SIZES["XL"])
            elif want.parent:
                self.assertEqual(spot.at, want.parent, want.key)

    def test_tasks_hang_off_their_project_and_subtasks_off_their_l_task(self):
        wants = {w.key: w for w in vault_atelier.wants(_big(), PROJECTS)}
        self.assertEqual(wants["faro-0"].parent, map_tree.PROJECT + "faro")
        self.assertEqual(wants["faro-sub-a"].parent, "faro-plan")
        self.assertEqual(wants["faro-plan"].size, map_tree.SIZES["L"])
        self.assertEqual(wants["faro-1"].size, map_tree.SIZES["M"])
        self.assertEqual(wants["loose-9"].parent, "")
        self.assertEqual(wants["loose-9"].size, vault_atelier.TASK_SIZE)

    def test_a_subtask_of_an_s_or_m_task_hangs_off_the_nearest_l_or_the_project(self):
        tasks = [map_tree.Task("Big", "big", "faro", "", 5000), map_tree.Task("Mid", "mid", "faro", "big", 1500),
                 map_tree.Task("Under mid", "under-mid", "faro", "mid", 100),
                 map_tree.Task("Small", "small", "faro", "", 100),
                 map_tree.Task("Under small", "under-small", "faro", "small", 100),
                 map_tree.Task("Loop a", "loop-a", "faro", "loop-b", 100),
                 map_tree.Task("Loop b", "loop-b", "faro", "loop-a", 100)]
        wants = {w.key: w for w in vault_atelier.wants(tasks, ["faro"])}
        self.assertEqual(wants["under-mid"].parent, "big")
        self.assertEqual(wants["under-small"].parent, map_tree.PROJECT + "faro")
        self.assertEqual(wants["loop-a"].parent, map_tree.PROJECT + "faro")

    def test_every_child_is_joined_to_its_parent_by_a_corridor(self):
        wants, spots = _lay(_big())
        rooms = {map_place.ROOT: ATELIER, **{k: s.placed.room for k, s in spots.items()}}
        for want in wants:
            spot = spots[want.key]
            chain = [rooms[spot.at], *spot.placed.corridors, spot.placed.room]
            self.assertTrue(spot.placed.corridors, want.key)
            for a, b in zip(chain, chain[1:]):
                self.assertTrue(_touch(a, b), (want.key, a, b))

    def test_same_input_same_layout(self):
        self.assertEqual(_lay(_big())[1], _lay(_big())[1])

    def test_without_reflow_placed_rooms_stay_put_when_a_task_comes(self):
        wants, before = _lay(_big())
        more = vault_atelier.wants([*_big(), map_tree.Task("Late", "faro-late", "faro", "", 100)], PROJECTS)
        after = map_place.lay(ATELIER, more, before, [vault_atelier.TITLE])
        self.assertEqual({k: after[k] for k in before}, before)
        self.assertEqual(after["faro-late"].at, map_tree.PROJECT + "faro")

    def test_a_project_s_subtree_is_kept_in_the_placed_data(self):
        _wants, spots = _lay(_big())
        tree = set(map_place.subtree(spots, map_tree.PROJECT + "huerto"))
        self.assertLessEqual({f"huerto-{s}" for s in ("plan", "0", "1", "2", "sub-a", "sub-b")}, tree)
        self.assertNotIn("faro-plan", tree)

    def test_the_tree_map_is_drawn_whole_with_project_rooms(self):
        layout = vault_atelier.layout(_big(), projects=PROJECTS)
        rooms = layout["rooms"]
        self.assertEqual(len([r for r in rooms if r.get("kind") == "project"]), 5)
        self.assertEqual(len([r for r in rooms if r.get("kind") == "task"]), 40)
        rects = [(*r["origin"], *r["size"]) for r in rooms]
        for i, a in enumerate(rects):
            for b in rects[i + 1:]:
                self.assertFalse(rp.overlaps(a, b), (a, b))
        manifest = dungeon_rooms.load_manifest()
        drawn = {(pu, pv) for _key, _piece, pu, pv, _floor in dungeon_rooms.placements(layout, manifest)}
        for room in rooms:
            self.assertIn(tuple(room["origin"]), drawn, room["name"])


class VaultTree(unittest.TestCase):
    def tearDown(self):
        rp.configure(None)

    def test_a_vault_with_no_projects_draws_today_s_map(self):
        root = _vault()
        self.addCleanup(shutil.rmtree, root, True)
        for n in range(12):
            _note(root, "1-Projects/general" if n % 2 else "2-Areas/home", f"task-{n}", f"Task {n}", body="x" * 5000)
        layout = vault_atelier.AtelierRooms(root).layout(100.0)
        rooms = [{k: v for k, v in r.items() if k != "link"} | ({"structure": [
            p for p in r["structure"] if p["piece"] not in map_props.PIECES]} if r.get("corridor") else {})
            for r in layout["rooms"]]  # DUNGEON-MAP.6's corridor objects aside
        digest = hashlib.sha256(json.dumps(dict(layout, rooms=rooms), sort_keys=True, default=list).encode()).hexdigest()
        self.assertEqual(digest, TODAY_12)

    def test_project_folders_parent_fields_and_note_sizes_come_from_the_vault(self):
        root = _vault()
        self.addCleanup(shutil.rmtree, root, True)
        _note(root, "1-Projects/faro", "plan", "Plan", body="x" * 4000)
        _note(root, "1-Projects/faro", "step", "Step", 'parent: "[[plan]]"\n')
        _note(root, "1-Projects/general", "loose", "Loose")
        (root / "1-Projects" / "quiet").mkdir()
        layout = vault_atelier.AtelierRooms(root).layout(100.0)
        rooms = {r["name"]: r for r in layout["rooms"]}
        self.assertEqual(rooms["faro"]["kind"], "project")
        self.assertEqual(tuple(rooms["faro"]["size"]), map_tree.SIZES["XL"])
        self.assertNotIn("quiet", rooms)
        self.assertNotIn("general", rooms)
        self.assertEqual(tuple(rooms["Plan"]["size"]), map_tree.SIZES["L"])
        self.assertEqual(tuple(rooms["Step"]["size"]), map_tree.SIZES["S"])
        self.assertEqual(tuple(rooms["Loose"]["size"]), vault_atelier.TASK_SIZE)
        self.assertEqual(rooms["Step"]["parent"], "task:plan")
        self.assertEqual(rooms["Plan"]["parent"], "project:faro")


if __name__ == "__main__":
    unittest.main()
