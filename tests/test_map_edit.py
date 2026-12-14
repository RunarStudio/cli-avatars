"""DUNGEON-MAP.5: the map as a file an AI rearranges: hand positions and sizes in ``.dungeon/map.json``, the MCP verbs
``map_read``, ``room_move``, ``room_resize``, ``map_reorganize``, ``rooms_reload``, and the open app picking it up. No Tk."""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))

import make_vault  # noqa: E402
from cli_avatars.app import map_edit, map_file, ops, vault_atelier  # noqa: E402
from cli_avatars.app import room_place as rp  # noqa: E402
from cli_avatars_mcp import map_tools  # noqa: E402
from vault import layout as vault_layout  # noqa: E402


def _digest(built: dict) -> str:
    return hashlib.sha256(json.dumps(built, sort_keys=True, default=list).encode()).hexdigest()


def _note(root: Path, folder: str, slug: str, title: str, body: str = "") -> None:
    path = root / folder / "tasks" / f"{slug}.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f"---\ntitle: {title}\nstatus: doing\n---\n{body}", encoding="utf-8")


def _rect(room: dict) -> tuple:
    return (*room["position"], *room["tiles"])


def _rooms(root: Path) -> dict:
    return {r["id"]: r for r in map_edit.read(root)["rooms"]}


def _free(root: Path, rid: str) -> list:
    """The nearest spot to the room's parent where the room stands alone, a corridor away (checked with the placer)."""
    rooms = _rooms(root)
    room, parent = rooms[rid], rooms[rooms[rid]["parent"]]
    taken = [_rect(r) for k, r in rooms.items() if k != rid] + [tuple(h) for r in rooms.values() if r["id"] != rid
                                                               for h in r["hall"]]
    taken.append(vault_atelier.TITLE)
    pu, pv, pw, ph = _rect(parent)
    w, h = room["tiles"]
    tasks, projects = vault_atelier.read(root)
    plan = map_file.read(root)
    spots = [(u, v) for u in range(pu - 30, pu + pw + 30) for v in range(pv - 30, pv + ph + 30)]
    for u, v in sorted(spots, key=lambda s: (abs(s[0] - pu) + abs(s[1] - pv), s)):
        if any(rp.overlaps((u - 1, v - 1, w + 2, h + 2), t) for t in taken) or (u, v) == tuple(room["position"]):
            continue
        size = plan.sizes().get(rid, "")
        pinned = map_file.Plan(plan.rules, tuple(r for r in plan.rooms if r[0] != rid) + ((rid, (u, v), size),))
        laid = vault_atelier.lay(tasks, projects, pinned)
        if laid[vault_atelier.room_key(rid)].placed.room[:2] == (u, v):
            return [u, v]
    raise AssertionError(f"no free spot for {rid}")


class _Vault(unittest.TestCase):
    def setUp(self):
        self.temp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.temp, True)
        self.root = self.temp / "vault"
        self.addCleanup(rp.configure, None)

    def sample(self) -> Path:
        make_vault.make(self.root, "small", 7)
        return self.root

    def plain(self) -> Path:
        vault_layout.create(self.root)
        return self.root


class MapReadTest(_Vault):
    def test_map_read_names_every_room_with_kind_size_position_parent_doors_and_the_corridor_rules(self):
        self.plain()
        _note(self.root, "1-Projects/faro", "plan", "Plan", body="x" * 4000)
        _note(self.root, "1-Projects/faro", "step", "Step")
        _note(self.root, "1-Projects/general", "loose", "Loose")
        got = map_edit.read(self.root)
        rooms = {r["id"]: r for r in got["rooms"]}
        self.assertEqual(set(rooms), {"atelier", "forja", "project:faro", "task:plan", "task:step", "task:loose"})
        self.assertEqual((rooms["project:faro"]["kind"], rooms["project:faro"]["size"]), ("project", "XL"))
        self.assertEqual((rooms["task:plan"]["kind"], rooms["task:plan"]["size"]), ("task", "L"))
        self.assertEqual(rooms["task:step"]["size"], "S")
        self.assertEqual(rooms["task:loose"]["size"], "M")
        self.assertEqual(rooms["task:plan"]["parent"], "project:faro")
        self.assertEqual(rooms["project:faro"]["parent"], "atelier")
        self.assertEqual(rooms["atelier"]["position"], [0, 0])
        for room in rooms.values():
            self.assertEqual(sorted(room), sorted(["id", "kind", "title", "size", "tiles", "position", "parent",
                                                   "doors", "hall", "pinned"]))
        door = rooms["task:plan"]["doors"][0]
        self.assertEqual(door["to"], "project:faro")
        self.assertEqual(len(door["at"]), 2)
        self.assertIn("task:plan", [d["to"] for d in rooms["project:faro"]["doors"]])
        self.assertEqual(got["corridors"]["width"], 3)
        self.assertEqual(got["corridors"]["max_len"], {"project": 12, "task": 12})
        self.assertIn("bounds", got)


class MoveTest(_Vault):
    def test_room_move_round_trip_file_map_read_and_the_drawn_map(self):
        self.sample()
        _note(self.root, "1-Projects/general", "loose", "Loose")
        spot = _free(self.root, "task:loose")
        got = map_edit.move(self.root, "task:loose", spot)
        self.assertTrue(got["ok"], got)
        saved = json.loads((self.root / map_file.PATH).read_text(encoding="utf-8"))
        self.assertEqual(saved["rooms"]["task:loose"]["at"], spot)
        room = _rooms(self.root)["task:loose"]
        self.assertEqual((room["position"], room["pinned"]), (spot, True))
        drawn = {r["name"]: r for r in vault_atelier.AtelierRooms(self.root).layout(100.0)["rooms"]}
        self.assertEqual(list(drawn["Loose"]["origin"]), spot)
        self.assertEqual([p.name for p in (self.root / ".dungeon").iterdir() if "map" in p.name], ["map.json"])

    def test_a_project_moves_with_its_tasks(self):
        self.plain()
        _note(self.root, "1-Projects/faro", "plan", "Plan", body="x" * 4000)
        _note(self.root, "1-Projects/faro", "step", "Step", body="x" * 1500)
        before = _rooms(self.root)
        u, v = before["project:faro"]["position"]
        got = map_edit.move(self.root, "project:faro", [u + 8, v])
        self.assertTrue(got["ok"], got)
        after = _rooms(self.root)
        for rid in ("project:faro", "task:plan", "task:step"):
            self.assertEqual(after[rid]["position"], [before[rid]["position"][0] + 8, before[rid]["position"][1]], rid)
        self.assertEqual(sorted(got["moved"]), ["project:faro", "task:plan", "task:step"])

    def test_refusals_unknown_id_overlap_out_of_bounds_fixed_and_nothing_written(self):
        self.sample()
        rooms = _rooms(self.root)
        task = next(k for k in rooms if k.startswith("task:"))
        other = next(k for k in rooms if k.startswith("task:") and k != task)
        cases = [("task:no-such-room", [40, 0], "unknown"), (task, [0, 0], "atelier"),
                 (task, rooms[other]["position"], other), (task, [100000, 0], "bounds"),
                 ("atelier", [40, 40], "stays"), (task, "e4", "position")]
        for rid, position, why in cases:
            got = map_edit.move(self.root, rid, position)
            self.assertFalse(got["ok"], (rid, position))
            self.assertIn(why, got["why"], (rid, position))
        self.assertFalse((self.root / map_file.PATH).exists())


class ResizeTest(_Vault):
    def test_room_resize_within_its_kind(self):
        self.sample()
        rooms = _rooms(self.root)
        task = next(k for k, r in rooms.items() if r["kind"] == "task" and r["size"] != "L")
        project = next(k for k, r in rooms.items() if r["kind"] == "project")
        got = map_edit.resize(self.root, task, "L")
        self.assertTrue(got["ok"], got)
        self.assertEqual(_rooms(self.root)[task]["size"], "L")
        self.assertEqual(_rooms(self.root)[task]["tiles"], [14, 10])
        for rid, size in ((task, "XL"), (project, "M"), (task, "huge"), ("forja", "S")):
            got = map_edit.resize(self.root, rid, size)
            self.assertFalse(got["ok"], (rid, size))
            self.assertTrue(got["why"])


class ReorganizeTest(_Vault):
    def test_a_list_is_validated_whole_and_clear_draws_today_s_map(self):
        self.sample()
        _note(self.root, "1-Projects/general", "loose", "Loose")
        plain = _digest(vault_atelier.AtelierRooms(self.root).layout(100.0))
        rooms = _rooms(self.root)
        task = next(k for k, r in rooms.items() if r["kind"] == "task" and r["size"] != "L" and k != "task:loose")
        bad = map_edit.reorganize(self.root, [{"id": task, "size": "L"}, {"id": "task:loose", "position": [0, 0]}])
        self.assertFalse(bad["ok"])
        self.assertIn("task:loose", bad["why"])
        self.assertFalse((self.root / map_file.PATH).exists())
        good = map_edit.reorganize(self.root, [{"id": task, "size": "L"},
                                               {"id": "task:loose", "position": _free(self.root, "task:loose")}])
        self.assertTrue(good["ok"], good)
        self.assertEqual(_rooms(self.root)[task]["size"], "L")
        self.assertTrue(_rooms(self.root)["task:loose"]["pinned"])
        self.assertTrue(map_edit.reorganize(self.root, clear=True)["ok"])
        self.assertEqual(json.loads((self.root / map_file.PATH).read_text(encoding="utf-8"))["rooms"], {})
        self.assertEqual(_digest(vault_atelier.AtelierRooms(self.root).layout(100.0)), plain)

    def test_a_vault_with_no_overrides_draws_the_same_map(self):
        self.sample()
        plain = _digest(vault_atelier.AtelierRooms(self.root).layout(100.0))
        before = map_edit.read(self.root)
        (self.root / ".dungeon").mkdir(exist_ok=True)
        (self.root / map_file.PATH).write_text('{"schema_version": 1, "rooms": {}}', encoding="utf-8")
        self.assertEqual(_digest(vault_atelier.AtelierRooms(self.root).layout(100.0)), plain)
        self.assertEqual(map_edit.read(self.root), before)

    def test_writes_keep_the_corridor_rules(self):
        self.sample()
        (self.root / ".dungeon").mkdir(exist_ok=True)
        (self.root / map_file.PATH).write_text('{"schema_version": 1, "corridors": {"width": 5}}', encoding="utf-8")
        self.assertTrue(map_edit.reorganize(self.root, clear=True)["ok"])
        saved = json.loads((self.root / map_file.PATH).read_text(encoding="utf-8"))
        self.assertEqual(saved["corridors"], {"width": 5})


class ReloadTest(_Vault):
    def test_the_open_map_picks_up_a_verb_or_a_hand_edit_and_keeps_an_unchanged_file(self):
        self.sample()
        _note(self.root, "1-Projects/general", "loose", "Loose")
        model = vault_atelier.AtelierRooms(self.root)
        first = model.layout(100.0)
        spot = _free(self.root, "task:loose")
        self.assertTrue(map_edit.move(self.root, "task:loose", spot)["ok"])
        self.assertIs(model.layout(100.5), first)  # not yet the next poll
        moved = model.layout(103.0)
        self.assertEqual(list({r["name"]: r for r in moved["rooms"]}["Loose"]["origin"]), spot)
        path = self.root / map_file.PATH
        path.write_text(path.read_text(encoding="utf-8"), encoding="utf-8")
        os.utime(path, ns=(path.stat().st_mtime_ns + 10**9,) * 2)
        self.assertIs(model.layout(106.0), moved)  # same content: same object, no flicker
        saved = json.loads(path.read_text(encoding="utf-8"))
        saved["rooms"] = {}
        path.write_text(json.dumps(saved), encoding="utf-8")
        self.assertEqual(_digest(model.layout(109.0)), _digest(first))

    def test_rooms_reload_lays_the_open_map_again_now(self):
        self.sample()
        _note(self.root, "1-Projects/general", "loose", "Loose")
        app = type("App", (), {})()
        app._session_rooms = vault_atelier.AtelierRooms(self.root)
        app._session_rooms.layout(100.0)
        spot = _free(self.root, "task:loose")
        self.assertTrue(map_edit.move(self.root, "task:loose", spot)["ok"])
        self.assertEqual(ops.reload_rooms(app), "")
        drawn = app._session_rooms.layout(100.1)
        self.assertEqual(list({r["name"]: r for r in drawn["rooms"]}["Loose"]["origin"]), spot)


class McpVerbsTest(_Vault):
    def setUp(self):
        super().setUp()
        self.sample()
        self.config = self.temp / "config.json"
        self.config.write_text(json.dumps({"vault": {"root": str(self.root)}}), encoding="utf-8")
        self.asked = []

        def ask(directory, port, verb):
            self.asked.append(verb)
            return {"ok": True}

        self.kw = {"config_path": self.config, "directory": self.temp, "ask": ask}

    def test_each_verb_round_trips_and_asks_the_open_app_to_reload(self):
        got = map_tools.map_read(config_path=self.config)
        rid = next(r["id"] for r in got["rooms"] if r["kind"] == "task" and r["size"] != "L")
        self.assertTrue(map_tools.room_resize(rid, "L", **self.kw)["ok"])
        spot = _free(self.root, rid)
        moved = map_tools.room_move(rid, spot, **self.kw)
        self.assertTrue(moved["ok"], moved)
        self.assertEqual(moved["app"], "shown now")
        self.assertEqual({r["id"]: r for r in map_tools.map_read(config_path=self.config)["rooms"]}[rid]["position"],
                         spot)
        self.assertTrue(map_tools.map_reorganize(clear=True, **self.kw)["ok"])
        self.assertTrue(map_tools.rooms_reload(**self.kw)["ok"])
        self.assertEqual(self.asked, ["rooms_reload"] * 4)

    def test_a_refusal_asks_nothing(self):
        got = map_tools.room_move("task:no-such-room", [40, 0], **self.kw)
        self.assertFalse(got["ok"])
        self.assertEqual(self.asked, [])

    def test_vault_off_says_so(self):
        self.config.write_text("{}", encoding="utf-8")
        self.assertFalse(map_tools.map_read(config_path=self.config)["ok"])


if __name__ == "__main__":
    unittest.main()
