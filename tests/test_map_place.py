"""DUNGEON-MAP.2: one placer for every vault room; no room, corridor or the Atelier ever overlaps, at any count. No Tk."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.app import dungeon_rooms, forge, map_place, vault_atelier  # noqa: E402
from cli_avatars.app import room_place as rp  # noqa: E402

ATELIER = (0, 0, 12, 9)
SIZES = ((10, 8), (6, 6), (14, 10), (10, 8), (6, 6))


def _wants(count: int, start: int = 0) -> list:
    return [map_place.Want(f"t{n:03d}", SIZES[n % len(SIZES)]) for n in range(start, start + count)]


def _rects(spots: dict) -> list:
    out = [ATELIER]
    for spot in spots.values():
        out += [spot.placed.room, *spot.placed.corridors]
    return out


def _tasks(count: int) -> list:
    return [(f"Task {n}", f"task-{n}") for n in range(count)]


class Placer(unittest.TestCase):
    def tearDown(self):
        rp.configure(None)

    def assert_apart(self, rects):
        for i, a in enumerate(rects):
            for b in rects[i + 1:]:
                self.assertFalse(rp.overlaps(a, b), (a, b))

    def test_no_room_or_corridor_overlaps_at_1_10_47_and_94_rooms(self):
        for count in (1, 10, 47, 94):
            spots = map_place.lay(ATELIER, _wants(count))
            self.assertEqual(len(spots), count)
            self.assert_apart(_rects(spots))

    def test_same_input_same_layout(self):
        self.assertEqual(map_place.lay(ATELIER, _wants(47)), map_place.lay(ATELIER, _wants(47)))

    def test_room_gap_keeps_rooms_apart(self):
        rp.configure(rp.Corridors(room_gap=2))
        spots = map_place.lay(ATELIER, _wants(30))
        rooms = [ATELIER, *[s.placed.room for s in spots.values()]]
        for i, (u, v, w, h) in enumerate(rooms):
            for other in rooms[i + 1:]:
                self.assertFalse(rp.overlaps((u - 2, v - 2, w + 4, h + 4), other), ((u, v, w, h), other))

    def test_a_full_area_grows_the_map_and_drops_nothing(self):
        rp.configure(rp.Corridors(room_gap=8, max_project=3, max_task=3, allow_jog=False))
        spots = map_place.lay(ATELIER, _wants(12), reserved=[(12, 9, 10, 5)])
        self.assertEqual(len(spots), 12)
        self.assert_apart([*_rects(spots), (12, 9, 10, 5)])

    def test_without_reflow_placed_rooms_stay_put_when_rooms_come_and_go(self):
        before = map_place.lay(ATELIER, _wants(20))
        wants = [w for w in _wants(20) if w.key != "t005"] + _wants(3, start=20)
        after = map_place.lay(ATELIER, wants, before)
        moved = [k for k, s in before.items() if k in after and after[k] != s and s.at != "t005"]
        self.assertEqual(moved, [])
        self.assertEqual(len(after), 22)
        self.assert_apart(_rects(after))

    def test_with_reflow_the_map_is_laid_again(self):
        rp.configure(rp.Corridors(auto_reflow=True))
        before = map_place.lay(ATELIER, _wants(20))
        wants = [w for w in _wants(20) if w.key != "t001"]
        self.assertEqual(map_place.lay(ATELIER, wants, before), map_place.lay(ATELIER, wants))

    def test_the_forja_keeps_its_spot_south_of_the_atelier(self):
        spots = map_place.lay(ATELIER, [map_place.Want("forja", forge.SIZE, forge.POINTS), *_wants(5)])
        self.assertEqual((spots["forja"].at, spots["forja"].point), (map_place.ROOT, forge.POINTS[0]))


class VaultMap(unittest.TestCase):
    def tearDown(self):
        rp.configure(None)

    def test_many_task_rooms_and_the_forja_never_overlap(self):
        layout = vault_atelier.layout(_tasks(47))
        rooms = layout["rooms"]
        self.assertEqual(len([r for r in rooms if r.get("kind") == "task"]), 47)
        self.assertIsNotNone(forge.room(layout))
        rects = [(*r["origin"], *r["size"]) for r in rooms]
        for i, a in enumerate(rects):
            for b in rects[i + 1:]:
                self.assertFalse(rp.overlaps(a, b), (a, b))

    def test_every_room_of_a_big_map_is_drawn(self):
        layout = vault_atelier.layout(_tasks(92))
        manifest = dungeon_rooms.load_manifest()
        last = layout["rooms"][-1]
        u, v = last["origin"]
        drawn = {(pu, pv) for _key, _piece, pu, pv, _floor in dungeon_rooms.placements(layout, manifest)}
        self.assertIn((u, v), drawn)

    def test_the_atelier_and_forja_titles_keep_their_dark_and_nothing_hangs_off_the_forja(self):
        tasks = _tasks(92)
        spots = map_place.lay((0, 0, *vault_atelier.SIZE), vault_atelier.wants(tasks), reserved=[vault_atelier.TITLE])
        forja = spots.pop(vault_atelier.FORJA).placed.room
        title = (forja[0], forja[1] + 8, 10, 5)
        for spot in spots.values():
            self.assertNotEqual(spot.at, vault_atelier.FORJA)
            for rect in (spot.placed.room, *spot.placed.corridors):
                self.assertFalse(rp.overlaps(rect, vault_atelier.TITLE), rect)
                self.assertFalse(rp.overlaps(rect, title), rect)

    def test_one_task_sits_east_of_the_atelier_as_before(self):
        layout = vault_atelier.layout(_tasks(1))
        task = next(r for r in layout["rooms"] if r.get("kind") == "task")
        self.assertEqual(task["origin"][1], 0)
        self.assertGreater(task["origin"][0], vault_atelier.SIZE[0])

    def test_more_than_three_doing_tasks_get_rooms(self):
        import shutil
        import tempfile

        from vault import layout as vault_layout

        root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, root, True)
        vault_layout.create(root)
        folder = root / "1-Projects" / "garden" / "tasks"
        folder.mkdir(parents=True)
        for n in range(6):
            (folder / f"t{n}.md").write_text(f"---\ntitle: Task {n}\nstatus: doing\n---\n", encoding="utf-8")
        rooms = vault_atelier.AtelierRooms(root).layout(100.0)["rooms"]
        self.assertEqual(len([r for r in rooms if r.get("kind") == "task"]), 6)


if __name__ == "__main__":
    unittest.main()
