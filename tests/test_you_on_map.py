"""YOU-ON-MAP step 4, one sample room (the Atelier): your avatar is dragged to where it walks, wears a skin you pick,
and uses four objects (chair, chest, bookshelf, painting); an idle bot uses one now and then.

Pure parts here, no tkinter in-process; the open app runs in a child process (``_you_on_map_probe.py``).
"""

import io
import os
import subprocess  # noqa: TID251  # the Tk floor runs in a child, like test_map_editor
import sys
import tempfile
import unittest
import wave
from pathlib import Path
from types import SimpleNamespace

from cli_avatars.app import cues, idle_props, map_tree, room_objs, room_objs_view, vault_atelier, you_skin, you_walk
from cli_avatars.app import room_objs_art as art
from cli_avatars.app import session_rooms as sr
from cli_avatars.app.av_roster import USER_ID
from cli_avatars.app.room_floor import Plan

ROOT = Path(__file__).resolve().parent.parent
T = map_tree.Task
TASKS = [T("Paint the lantern", "paint-the-lantern", "faro", "", 500), T("Oil the gate", "oil-the-gate", "faro", "", 1500),
         T("Sweep", "sweep", "", "", 100)]


def _layout(tasks=TASKS, projects=("faro",)):
    return vault_atelier.layout(tasks, None, list(projects))


class Placement(unittest.TestCase):
    def test_the_sample_room_holds_the_four_objects_once_each(self):
        objs = room_objs.place(_layout())
        self.assertEqual([o.kind for o in objs], list(room_objs.KINDS))
        self.assertEqual({o.room for o in objs}, {vault_atelier.NAME})
        self.assertEqual(len({o.cell for o in objs}), 4)

    def test_the_same_map_gives_the_same_tiles_and_a_map_without_an_atelier_none(self):
        self.assertEqual(room_objs.place(_layout()), room_objs.place(_layout()))
        self.assertEqual(room_objs.place(_layout([], [])), room_objs.place(_layout([], [])))
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(room_objs.place(sr.SessionRooms(Path(tmp) / "rooms.json").layout(0.0)), [])
        self.assertEqual(room_objs.place(None), [])

    def test_objects_keep_off_furniture_and_doors_and_their_spots_are_walkable(self):
        for tasks, projects in ((TASKS, ["faro"]), ([], []), (TASKS[2:], [])):
            layout = _layout(tasks, projects)
            plan = Plan.from_layout(layout)
            room = layout["rooms"][0]
            u0, v0 = room["origin"]
            used = {(u0 + a, v0 + b) for a, b in (*idle_props._used(room), *room_objs.DRESSED)}
            doors = [(int(p[0]), int(p[1])) for d in plan.doors for p in d.path]
            floor = plan.floor(room["name"])
            for obj in room_objs.place(layout):
                self.assertNotIn(obj.cell, used, obj)
                self.assertTrue(floor.holds(*obj.spots[0]) and plan.walkable(*obj.spots[0]), obj)
                if obj.kind in (room_objs.CHAIR, room_objs.CHEST):
                    self.assertTrue(floor.holds(*obj.centre), obj)
                    self.assertTrue(all(abs(obj.cell[0] - a) + abs(obj.cell[1] - b) > 1 for a, b in doors), obj)

    def test_a_drop_near_an_object_finds_it_and_a_far_one_does_not(self):
        objs = room_objs.place(_layout())
        chest = next(o for o in objs if o.kind == room_objs.CHEST)
        self.assertEqual(room_objs.near(objs, (chest.centre[0] + 0.6, chest.centre[1] + 0.4)), chest)
        self.assertEqual(room_objs.near(objs, chest.spots[0]), chest)
        self.assertIsNone(room_objs.near(objs, (chest.centre[0] + 60, chest.centre[1])))


class Use(unittest.TestCase):
    def setUp(self):
        self.objs = {o.kind: o for o in room_objs.place(_layout())}
        self.plays = room_objs.Plays()

    def test_a_use_runs_walk_play_end_and_back_to_idle(self):
        chest = self.objs[room_objs.CHEST]
        self.assertEqual(self.plays.phase(chest.oid, 0.0), (room_objs.IDLE, 0.0))
        self.assertTrue(self.plays.start(chest, USER_ID, 10.0, arrive=12.0))
        self.assertEqual(self.plays.phase(chest.oid, 11.0)[0], room_objs.WALK)
        self.assertEqual(self.plays.step(11.0), [])
        self.assertEqual(self.plays.step(12.0), [(room_objs.PLAY, chest.oid, USER_ID)])
        self.assertEqual(self.plays.step(12.5), [])  # said once
        state, seconds = self.plays.phase(chest.oid, 13.0)
        self.assertEqual((state, round(seconds, 3)), (room_objs.PLAY, 1.0))
        end = 12.0 + room_objs.PLAY_S[room_objs.CHEST]
        self.assertEqual(self.plays.step(end), [(room_objs.END, chest.oid, USER_ID)])
        self.assertEqual(self.plays.phase(chest.oid, end + 0.1)[0], room_objs.END)
        self.assertIsNone(self.plays.using(USER_ID))
        self.assertEqual(self.plays.step(end + room_objs.END_S), [(room_objs.IDLE, chest.oid, USER_ID)])
        self.assertEqual(self.plays.phase(chest.oid, end + room_objs.END_S), (room_objs.IDLE, 0.0))
        self.assertEqual(self.plays.step(end + 9.0), [])

    def test_one_avatar_per_object_and_one_object_per_avatar(self):
        chest, shelf = self.objs[room_objs.CHEST], self.objs[room_objs.SHELF]
        self.assertTrue(self.plays.start(chest, "bot:a", 0.0))
        self.assertFalse(self.plays.start(chest, USER_ID, 0.5))
        self.assertEqual(self.plays.user(chest.oid), "bot:a")
        self.assertTrue(self.plays.start(shelf, "bot:a", 1.0))  # it lets go of the chest
        self.assertEqual(self.plays.using("bot:a"), shelf.oid)
        self.assertEqual(self.plays.phase(chest.oid, 1.1)[0], room_objs.END)

    def test_the_chair_holds_its_sitter_until_it_walks_away(self):
        chair = self.objs[room_objs.CHAIR]
        self.assertTrue(self.plays.start(chair, USER_ID, 0.0, arrive=1.0, hold=True))
        self.plays.step(1.0)
        self.assertEqual(self.plays.phase(chair.oid, 500.0)[0], room_objs.PLAY)
        self.assertEqual(self.plays.stop(USER_ID, 501.0), chair.oid)
        self.assertEqual(self.plays.phase(chair.oid, 501.1)[0], room_objs.END)
        self.assertEqual([e[0] for e in self.plays.step(501.0 + room_objs.END_S)], [room_objs.END, room_objs.IDLE])

    def test_a_walk_called_off_before_arriving_plays_nothing(self):
        chest = self.objs[room_objs.CHEST]
        self.plays.start(chest, USER_ID, 0.0, arrive=5.0)
        self.plays.stop(USER_ID, 2.0)
        self.assertNotIn(room_objs.PLAY, [e[0] for e in self.plays.step(6.0)])

    def test_a_bots_turn_is_the_same_for_the_same_slot_and_skips_a_taken_object(self):
        objs = list(self.objs.values())
        found = room_objs.turn(objs, ["bot:b", "bot:a"], self.plays, 100.0)
        self.assertEqual(found, room_objs.turn(objs, ["bot:a", "bot:b"], self.plays, 100.0 + 1.0))
        self.assertIn(found[1].kind, room_objs.BOT_KINDS)
        self.assertIsNone(room_objs.turn(objs, [], self.plays, 100.0))
        self.plays.start(found[1], USER_ID, 100.0)
        self.assertIsNone(room_objs.turn(objs, ["bot:a", "bot:b"], self.plays, 100.0))
        picked = {room_objs.turn(objs, ["bot:a"], room_objs.Plays(), n * room_objs.EVERY_S)[1].kind for n in range(40)}
        self.assertEqual(picked, set(room_objs.BOT_KINDS))


class _Hall:
    """The Hall's walking parts, as ``room_objs_view.update`` uses them."""

    def __init__(self, layout, rooms):
        self._plan = (layout, Plan.from_layout(layout))
        self._feet, self._trips, self.rooms, self.moved = {}, {}, rooms, []

    def room_of(self, aid):
        return self.rooms.get(aid)

    def _where(self, plan, aid, now):
        return plan.floor(self.rooms[aid]).centre(), 1

    def _seconds(self, path):
        return 2.0

    def move(self, aid, room, now, keep=True):
        self.moved.append((aid, room))
        return True


class Bots(unittest.TestCase):
    def test_an_idle_bot_of_the_room_walks_to_an_object_uses_it_and_goes_back(self):
        layout = _layout()
        played = []
        old, cues._player = cues._player, lambda name, app: played.append(name)
        self.addCleanup(setattr, cues, "_player", old)
        book = SimpleNamespace()
        life = SimpleNamespace(book=book, app=SimpleNamespace(config={}))
        agents = {"bot:a": SimpleNamespace(status="idle", parent_id=None),
                  "bot:busy": SimpleNamespace(status="busy", parent_id=None),
                  "bot:far": SimpleNamespace(status="idle", parent_id=None)}
        hall = _Hall(layout, {"bot:a": "Atelier", "bot:busy": "Atelier", "bot:far": "faro"})
        plan = hall._plan[1]
        self.assertEqual(room_objs_view.update(life, hall, plan, agents, set(), 1000.0), {"bot:a"})
        view = room_objs_view.view_for(book)
        obj = view.obj(view.plays.using("bot:a"))
        self.assertEqual(hall._trips["bot:a"][0][-1], obj.spots[0])
        self.assertEqual(room_objs_view.rest(book, "bot:a")[0], obj.spots[0])
        self.assertIsNone(room_objs_view.rest(book, "bot:far"))
        self.assertEqual(played, [])
        hall._trips.clear()
        room_objs_view.update(life, hall, plan, agents, set(), 1002.0)
        self.assertEqual(played, [room_objs.CUES[obj.kind]])
        self.assertEqual(room_objs_view.update(life, hall, plan, agents, set(), 1002.0 + room_objs.PLAY_S[obj.kind]), set())
        self.assertEqual(hall.moved, [("bot:a", "Atelier")])
        self.assertEqual(played, [room_objs.CUES[obj.kind]])

    def test_a_bot_that_starts_to_work_lets_go(self):
        layout = _layout()
        book = SimpleNamespace()
        life = SimpleNamespace(book=book, app=SimpleNamespace(config={"sound": {"cues": False}}))
        agents = {"bot:a": SimpleNamespace(status="idle", parent_id=None)}
        hall = _Hall(layout, {"bot:a": "Atelier"})
        room_objs_view.update(life, hall, hall._plan[1], agents, set(), 1000.0)
        agents["bot:a"].status = "busy"
        hall._trips.clear()
        self.assertEqual(room_objs_view.update(life, hall, hall._plan[1], agents, set(), 1001.0), set())
        self.assertIsNone(room_objs_view.view_for(book).plays.using("bot:a"))


class Keeper(unittest.TestCase):
    def test_the_spot_is_kept_and_a_saved_spot_off_the_floor_is_put_back_on_it(self):
        layout = _layout()
        plan = Plan.from_layout(layout)
        with tempfile.TemporaryDirectory() as tmp:
            self.assertTrue(you_walk.save(tmp, "Atelier", (4.25, 6.5)))
            self.assertEqual(you_walk.spot(plan, layout, you_walk.load(tmp)), ("Atelier", (4.25, 6.5)))
            you_walk.save(tmp, "Atelier", (0.2, 40.0))  # in the wall, past the front edge
            room, feet = you_walk.spot(plan, layout, you_walk.load(tmp))
            self.assertTrue(plan.floor(room).holds(*feet) and plan.walkable(*feet), feet)

    def test_the_skin_is_kept_and_a_bad_file_is_the_keeper(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(you_skin.load(tmp), you_skin.KEEPER)
            self.assertTrue(you_skin.save(tmp, "forest_scout"))
            self.assertEqual(you_skin.load(tmp), "forest_scout")
            self.assertFalse(you_skin.save(tmp, "../etc"))
            self.assertEqual(you_skin.load(tmp), "forest_scout")
            Path(tmp).joinpath(*you_skin.STORE).write_text('{"skin": 7}', encoding="utf-8")
            self.assertEqual(you_skin.load(tmp), you_skin.KEEPER)

    def test_the_keeper_is_the_first_skin_and_sits(self):
        self.assertEqual(you_skin.skins()[0], you_skin.KEEPER)
        idle = you_skin.image(you_skin.KEEPER, you_skin.IDLE, 0, 2, False)
        sit = you_skin.image(you_skin.KEEPER, you_skin.SIT, 0, 2, False)
        self.assertEqual(idle.size, sit.size)
        self.assertNotEqual(idle.tobytes(), sit.tobytes())
        self.assertEqual(you_skin.image("no_such_skin", you_skin.IDLE, 0, 2, False).tobytes(), idle.tobytes())

    def test_a_sheet_skin_fills_the_keepers_box_with_its_feet_on_the_floor_row(self):
        from cli_avatars.app import you_art
        from cli_avatars.sprites.registry import REGISTRY, load_sprites

        if not REGISTRY.has("forest_scout"):
            load_sprites(REGISTRY)
        self.assertIn("forest_scout", you_skin.skins())
        for pose in (you_skin.IDLE, you_skin.WALK):
            image = you_skin.image("forest_scout", pose, 0, 2, True)
            self.assertEqual(image.size, (you_art.SIZE * 2, you_art.SIZE * 2))
            self.assertAlmostEqual(image.getbbox()[3], (you_art.FEET + 1) * 2, delta=4, msg=pose)
        idle, sit = (you_skin.image("forest_scout", pose, 0, 2, False) for pose in (you_skin.IDLE, you_skin.SIT))
        self.assertNotEqual(idle.tobytes(), sit.tobytes())


class Art(unittest.TestCase):
    def test_every_object_moves_while_used_and_draws_the_same_frame_again(self):
        for kind in room_objs.KINDS:
            idle = art.frame(kind, room_objs.IDLE, 0)
            used = {art.frame(kind, room_objs.PLAY, s).image.tobytes() for s in range(art.OPEN[kind] + art.LOOP[kind])}
            self.assertNotIn(idle.image.tobytes(), used, kind)
            self.assertGreaterEqual(len(used), 2, kind)
            art.frame.cache_clear()
            self.assertEqual(art.frame(kind, room_objs.IDLE, 0).image.tobytes(), idle.image.tobytes(), kind)
            self.assertEqual(art.frame(kind, room_objs.WALK, 0).image.tobytes(), idle.image.tobytes(), kind)

    def test_steps_run_the_opening_once_then_loop(self):
        chest = room_objs.CHEST
        first = [art.step_of(chest, room_objs.PLAY, n / art.HZ + 0.01) for n in range(art.OPEN[chest])]
        self.assertEqual(first, list(range(art.OPEN[chest])))
        late = {art.step_of(chest, room_objs.PLAY, 1.0 + n / art.HZ) for n in range(40)}
        self.assertEqual(late, set(range(art.OPEN[chest], art.OPEN[chest] + art.LOOP[chest])))
        self.assertEqual(art.step_of(chest, room_objs.END, 9.0), art.CLOSE - 1)
        self.assertEqual(art.step_of(chest, room_objs.IDLE, 9.0), 0)

    def test_the_painting_hangs_crooked_until_straightened_and_its_boat_bobs(self):
        crooked = art.frame(room_objs.PAINTING, room_objs.IDLE, 0, False).image
        straight = art.frame(room_objs.PAINTING, room_objs.IDLE, 0, True).image
        self.assertNotEqual(crooked.tobytes(), straight.tobytes())
        self.assertEqual(art.frame(room_objs.PAINTING, room_objs.END, 0, False).image.tobytes(), straight.tobytes())
        self.assertGreaterEqual(len({art.frame(room_objs.PAINTING, room_objs.IDLE, s, True).image.tobytes()
                                     for s in range(art.BOB)}), 2)

    def test_each_object_has_a_short_soft_cue(self):
        self.assertEqual(set(room_objs.CUES), set(room_objs.KINDS))
        clips = set()
        for name in room_objs.CUES.values():
            with wave.open(io.BytesIO(cues.wav(name))) as clip:
                seconds = clip.getnframes() / clip.getframerate()
                clips.add(clip.readframes(clip.getnframes()))
            self.assertTrue(0.3 <= seconds <= 2.0, (name, seconds))
            self.assertEqual(cues.wav(name), cues.wav(name))
        self.assertEqual(len(clips), 4)


class OpenApp(unittest.TestCase):
    def test_the_open_app_drags_the_avatar_changes_its_skin_and_uses_the_objects(self):
        with tempfile.TemporaryDirectory() as tmp:
            env = dict(os.environ, CLI_AVATARS_DATA_DIR=str(Path(tmp) / "appdata"), HOME=str(Path(tmp) / "home"))
            result = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_you_on_map_probe.py"), str(ROOT), str(Path(tmp) / "w")],
                capture_output=True, text=True, timeout=170, env=env,
            )
        if result.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr[-3000:])
        self.assertTrue(result.stdout.rstrip().endswith("done"), result.stdout)


if __name__ == "__main__":
    unittest.main()
