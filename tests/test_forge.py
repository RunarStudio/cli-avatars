"""FORJA: the forge room on the map; its central forge opens the start card (setup and the app check).

Pure parts here, no tkinter in-process; the Tk floor runs in a child process (``_forge_probe.py``).
"""

import io
import subprocess  # noqa: TID251  # the Tk floor runs in a child, like test_room_tip
import sys
import tempfile
import unittest
import wave
from pathlib import Path
from types import ModuleType, SimpleNamespace
from unittest import mock

import numpy as np

from cli_avatars.app import cues, forge, forge_art, forge_view, map_doors, vault_atelier
from cli_avatars.app import room_place as rp

ROOT = Path(__file__).resolve().parent.parent
TASKS = [("Paint the pebble", "a"), ("Measure the window", "b"), ("Count the lanterns", "c")]


def _rects(layout, skip=None):
    return [(*r["origin"], *r["size"]) for r in layout["rooms"] if r is not skip and r.get("build") != skip]


def _middle(box):
    return ((box[0] + box[2]) / 2.0, (box[1] + box[3]) / 2.0)


def _app(layout, corner=(100.0, 50.0, 2)):
    painter = SimpleNamespace(layout=layout, _corner=lambda: corner)
    shown = []
    dungeon = SimpleNamespace(scene=SimpleNamespace(_rooms_painter=painter), _center="dungeon",
                              show_center=shown.append)
    return SimpleNamespace(dungeon=dungeon, config={}, places=SimpleNamespace(_now=1000.0)), shown


class OnTheMap(unittest.TestCase):
    def test_vault_map_has_the_forja_joined_by_a_corridor(self):
        for tasks in ([], TASKS):
            layout = vault_atelier.layout(tasks)
            room = forge.room(layout)
            self.assertIsNotNone(room, tasks)
            self.assertEqual((room["name"], room["kind"], tuple(room["size"])), ("Forja", "forge", forge.SIZE))
            mine = [r for r in layout["rooms"] if r.get("build") == room["build"]]
            self.assertTrue(any(r.get("corridor") for r in mine))
            others = _rects(layout, skip=room["build"])
            for r in mine:
                self.assertFalse(any(rp.overlaps((*r["origin"], *r["size"]), o) for o in others), r["name"])
            self.assertEqual(len(layout["rooms"]), 1 + 2 * len(tasks) + len(mine))

    def test_a_room_named_forja_keeps_the_name(self):
        layout = vault_atelier.layout()
        self.assertIs(forge.extend(layout), layout)

    def test_your_avatar_does_not_make_its_home_in_it(self):
        from cli_avatars.app.room_floor import Plan
        from cli_avatars.app.you_walk import home_room

        for tasks in ([], TASKS):
            layout = vault_atelier.layout(tasks)
            self.assertEqual(home_room(layout, Plan.from_layout(layout)), tasks[-1][0] if tasks else "Atelier")

    def test_no_idle_object_lands_in_it(self):
        from cli_avatars.app import idle_props

        self.assertNotIn("Forja", [r["name"] for r in idle_props._rooms(vault_atelier.layout())])


class Doors(unittest.TestCase):
    def setUp(self):
        self.layout = vault_atelier.layout()
        self.doors = dict(map_doors.boxes(self.layout))

    def test_forge_bellows_and_lava_are_on_the_map(self):
        self.assertEqual(set(self.doors), {"tasks", "forge", "forge:bellows", "forge:embers", "forge:bell"})
        for name in ("forge", "forge:bellows", "forge:embers", "forge:bell"):
            x, y = _middle(self.doors[name])
            self.assertEqual(map_doors.hit(self.layout, (0.0, 0.0, 1), x, y), name)

    def test_click_on_the_forge_opens_the_start_card(self):
        app, shown = _app(self.layout)
        opened = []
        card = ModuleType("cli_avatars.app.start_card")
        card.reopen = opened.append
        wx, wy = _middle(self.doors["forge"])
        with mock.patch.dict(sys.modules, {"cli_avatars.app.start_card": card}):
            self.assertTrue(map_doors.open_at(app, 100.0 + wx * 2, 50.0 + wy * 2))
        self.assertEqual(opened, [app])
        self.assertEqual(shown, [])

    def test_bellows_and_lava_do_little(self):
        for name, cue, key in (("forge:bellows", "bellows", "puff"), ("forge:embers", "lava", "pop")):
            app, shown = _app(self.layout)
            played = []
            wx, wy = _middle(self.doors[name])
            with mock.patch.object(cues, "_player", lambda cue_name, _app: played.append(cue_name)):
                self.assertTrue(map_doors.open_at(app, 100.0 + wx * 2, 50.0 + wy * 2))
            self.assertEqual((played, shown), ([cue], []))
            self.assertEqual(forge_view.state(app)[key], 1000.0)
            self.assertEqual(forge_view.frame(forge_view.state(app)[key], 1000.0), 0)
            self.assertEqual(forge_view.frame(forge_view.state(app)[key], 1000.0 + 5.0), -1)


class Art(unittest.TestCase):
    def test_stamp_lights_the_room_and_pours_lava(self):
        from PIL import Image

        layout = vault_atelier.layout()
        room = forge.room(layout)
        x, y, w, h = forge_art.box_at(room)
        plain = Image.new("RGBA", (w + 40, h + 40), (40, 34, 60, 255))
        plain.info["origin"] = (x - 20, y - 20)
        self.assertTrue(forge_art.stamp(plain, layout))
        px = np.asarray(plain).astype(int)
        hot = (px[..., 0] > 230) & (px[..., 1] > 90) & (px[..., 2] < 110)
        self.assertGreater(int(hot.sum()), 150)
        self.assertGreater(px[..., 0].mean() / px[..., 2].mean(), 1.3 * 40 / 60)
        self.assertFalse(forge_art.stamp(Image.new("RGBA", (8, 8)), {"rooms": []}))

    def test_two_smiths_hammer_in_turn_and_a_hit_throws_sparks(self):
        frames = [np.asarray(forge_art.fx(step, -1, -1)).astype(int) for step in range(forge_art.LOOP)]
        self.assertEqual(len({f.tobytes() for f in frames}), forge_art.LOOP)

        def sparks(frame):
            return int(((frame[..., 0] > 250) & (frame[..., 1] > 235) & (frame[..., 3] == 255)).sum())

        first, second = sorted(forge_art.HITS)
        calm = min(sparks(f) for f in frames)
        self.assertGreater(sparks(frames[first]), calm + 8)
        self.assertGreater(sparks(frames[second]), calm + 8)
        self.assertEqual(second - first, forge_art.STEPS // 2)
        self.assertIs(forge_art.fx(first, -1, -1), forge_art.fx(first, -1, -1))

    def test_bellows_puff_and_ember_pop_change_the_frame(self):
        calm = np.asarray(forge_art.fx(5, -1, -1)).astype(int)
        for puff, pop in ((2, -1), (-1, 2)):
            self.assertGreater(int((np.asarray(forge_art.fx(5, puff, pop)) != calm).any(axis=-1).sum()), 20)


class Sound(unittest.TestCase):
    def test_cues_are_short_wavs(self):
        for name in ("hammer", "hammer-b", "bellows", "lava", "alarm", "crackle", "hiss"):
            with wave.open(io.BytesIO(cues.wav(name))) as clip:
                frames = np.frombuffer(clip.readframes(clip.getnframes()), dtype=np.int16)
                self.assertLess(clip.getnframes() / clip.getframerate(), 1.2, name)
            self.assertGreater(int(np.abs(frames).max()), 3000, name)

    def test_hammer_sounds_on_a_hit_only_while_the_pointer_is_in_the_forja(self):
        first, second = sorted(forge_art.HITS)
        played = []
        app = SimpleNamespace(config={})
        memo = SimpleNamespace()
        with mock.patch.object(cues, "_player", lambda name, _app: played.append(name)):
            for step in range(forge_art.STEPS):
                forge_view.beat(memo, app, step, hover=False)
            self.assertEqual(played, [])
            for step in (first - 1, first, first, first + 1, second):
                forge_view.beat(memo, app, step, hover=True)
            self.assertEqual(played, ["hammer", "hammer-b"])
            app.config = {"sound": {"cues": False}}
            forge_view.beat(memo, app, first, hover=True)
            self.assertEqual(played, ["hammer", "hammer-b"])


class IdleCost(unittest.TestCase):
    def test_one_image_per_step_and_a_bounded_loop(self):
        state = {}
        keys = [forge_view.key(1000.0 + i / 60.0, state, 2) for i in range(60 * 6)]
        self.assertEqual(len(set(keys)), forge_art.LOOP)
        self.assertEqual(forge_view.key(1000.01, state, 2), forge_view.key(1000.02, state, 2))
        changes = sum(a != b for a, b in zip(keys, keys[1:]))
        self.assertLessEqual(changes, 6 * forge_view.FX_HZ)


def _report(*statuses):
    return SimpleNamespace(checks=[SimpleNamespace(status=s) for s in statuses])


def _solid(frame, at, up=16, half=6):
    """Opaque pixels of a dwarf standing with its feet at layer pixel ``at``."""
    x, y = round(at[0]), round(at[1])
    return int((frame[max(0, y - up):y + 1, max(0, x - half):x + half + 1, 3] == 255).sum())


def _molten(frame):
    return (frame[..., 0] > 240) & (frame[..., 1] > 90) & (frame[..., 2] < 150) & (frame[..., 3] == 255)


class Health(unittest.TestCase):
    def test_the_boot_check_is_the_signal(self):
        app = SimpleNamespace(config={})
        self.assertFalse(forge_view.failing(app, 0.0))
        app._bootcheck_report = _report("ok", "warn", "ok")
        self.assertFalse(forge_view.failing(app, 0.0))
        for bad in ("fail", "timeout"):
            app._bootcheck_report = _report("ok", bad)
            self.assertTrue(forge_view.failing(app, 0.0), bad)
        app._bootcheck_report = _report("ok")
        self.assertFalse(forge_view.failing(app, 0.0))

    def test_heat_rises_while_failing_and_falls_when_fixed(self):
        app = SimpleNamespace(config={}, _bootcheck_report=_report("ok"))
        with mock.patch.object(cues, "_player", lambda *_: None):
            self.assertEqual(forge_view.heat(app, 1000.0), 0)
            app._bootcheck_report = _report("fail")
            rise = [forge_view.heat(app, 1000.0 + i / 8.0) for i in range(80)]
            self.assertEqual((rise[0] > 0, rise[-1]), (True, forge_art.HOT))
            self.assertEqual(rise, sorted(rise))
            app._bootcheck_report = _report("ok")
            fall = [forge_view.heat(app, 1010.0 + i / 8.0) for i in range(80)]
            self.assertLess(fall[0], 0)
            self.assertEqual(fall[-1], 0)
            self.assertEqual(fall, sorted(fall))

    def test_the_bell_runs_a_drill_and_the_flag_holds_the_chaos(self):
        layout = vault_atelier.layout()
        app, _shown = _app(layout)
        wx, wy = _middle(dict(map_doors.boxes(layout))["forge:bell"])
        with mock.patch.object(cues, "_player", lambda *_: None):
            self.assertFalse(forge_view.failing(app, 1000.0))
            self.assertTrue(map_doors.open_at(app, 100.0 + wx * 2, 50.0 + wy * 2))
        self.assertTrue(forge_view.failing(app, 1000.0 + forge_view.DRILL - 1))
        self.assertFalse(forge_view.failing(app, 1000.0 + forge_view.DRILL + 1))
        with mock.patch.dict("os.environ", {forge_view.FLAG: "1"}):
            self.assertTrue(forge_view.failing(SimpleNamespace(config={}), 0.0))

    def test_the_tip_says_something_failed(self):
        app = SimpleNamespace(config={}, _bootcheck_report=_report("fail"))
        self.assertIn("failed", " ".join(forge_view.tip(app, 0.0)))
        app._bootcheck_report = _report("ok")
        self.assertEqual(forge_view.tip(app, 0.0), list(forge.TIP))


class Crew(unittest.TestCase):
    JOBS = {"smith", "smith-b", "tinker", "bellows", "ore", "quench", "sharpen", "cart"}

    def test_eight_dwarves_work_the_healthy_forge(self):
        from cli_avatars.app import forge_crew

        looks = set()
        for step in range(0, forge_art.LOOP, 3):
            crew = forge_crew.crew(step, 0)
            self.assertEqual({a.job for a in crew}, self.JOBS)
            frame = np.asarray(forge_art.fx(step, -1, -1))
            for actor in crew:
                self.assertGreater(_solid(frame, actor.at), 45, (step, actor.job))
            looks |= {a.who for a in crew}
        self.assertEqual(len(looks), 8)

    def test_each_job_is_a_small_loop(self):
        from cli_avatars.app import forge_crew

        seen = {job: set() for job in self.JOBS}
        for step in range(forge_art.LOOP):
            for actor in forge_crew.crew(step, 0):
                seen[actor.job].add((actor.at, actor.image.tobytes()))
        for job, frames in seen.items():
            self.assertGreaterEqual(len(frames), 2, job)
        walked = {job for job in self.JOBS if len({at for at, _ in seen[job]}) > 4}
        self.assertEqual(walked, {"ore", "cart"})

    def test_in_chaos_the_eight_run(self):
        from cli_avatars.app import forge_crew

        moved = set()
        first = {a.job: a.at for a in forge_crew.crew(0, forge_art.HOT)}
        self.assertEqual(set(first), self.JOBS)
        for step in range(forge_art.LOOP):
            crew = forge_crew.crew(step, forge_art.HOT)
            self.assertEqual(len(crew), 8)
            moved |= {a.job for a in crew if a.at != first[a.job]}
        self.assertGreaterEqual(len(moved), 6)
        self.assertEqual({a.job: a.at for a in forge_crew.crew(0, -3)}, {a.job: a.at for a in forge_crew.crew(0, 0)})


class Chaos(unittest.TestCase):
    def test_calm_frame_is_the_default(self):
        self.assertEqual(forge_art.fx(4, -1, -1, 0).tobytes(), forge_art.fx(4, -1, -1).tobytes())

    def test_lava_spills_over_the_floor(self):
        from cli_avatars.app import forge_geo

        outside = ~forge_art._lava_mask() & forge_geo.floor()
        calm = int((_molten(np.asarray(forge_art.fx(4, -1, -1)).astype(int)) & outside).sum())
        half = int((_molten(np.asarray(forge_art.fx(4, -1, -1, forge_art.HOT // 2)).astype(int)) & outside).sum())
        full = int((_molten(np.asarray(forge_art.fx(4, -1, -1, forge_art.HOT)).astype(int)) & outside).sum())
        self.assertLess(calm, 400)
        self.assertGreater(half, calm + 800)
        self.assertGreater(full, half + 1500)

    def test_objects_burn_with_flame_and_smoke(self):
        from cli_avatars.app import forge_chaos

        self.assertGreaterEqual(len(forge_chaos.BURNING), 4)
        calm = np.asarray(forge_art.fx(4, -1, -1)).astype(int)
        hot = np.asarray(forge_art.fx(4, -1, -1, forge_art.HOT)).astype(int)
        for name, (x, y) in forge_chaos.fires().items():
            x, y = round(x), round(y)
            box = (slice(max(0, y - 22), y + 1), slice(max(0, x - 9), x + 10))
            self.assertGreater(int(_molten(hot[box]).sum()), int(_molten(calm[box]).sum()) + 25, name)

        def smoke(f):
            return int(((f[..., 0] > 50) & (f[..., 0] < 200) & (f[..., 3] > 100) & (f[..., 3] < 255)).sum())

        self.assertGreater(smoke(hot), smoke(calm) + 300)

    def test_the_room_glows_red(self):
        from cli_avatars.app import forge_geo

        room = forge_geo.floor()

        def red(f):
            return float((f[..., 0] * (f[..., 3] / 255.0))[room].mean() - (f[..., 2] * (f[..., 3] / 255.0))[room].mean())
        calm = red(np.asarray(forge_art.fx(4, -1, -1)).astype(float))
        self.assertGreater(red(np.asarray(forge_art.fx(4, -1, -1, forge_art.HOT)).astype(float)), calm + 40)

    def test_cooling_leaves_dark_crust_then_nothing(self):
        cooling = np.asarray(forge_art.fx(4, -1, -1, -forge_art.HOT // 2)).astype(int)
        hot = np.asarray(forge_art.fx(4, -1, -1, forge_art.HOT)).astype(int)
        self.assertLess(int(_molten(cooling).sum()), int(_molten(hot).sum()) - 1500)
        crust = (cooling[..., :3].sum(axis=-1) < 150) & (cooling[..., 3] > 150)
        self.assertGreater(int(crust.sum()), int(((hot[..., :3].sum(axis=-1) < 150) & (hot[..., 3] > 150)).sum()) + 500)


class ChaosSound(unittest.TestCase):
    def test_alarm_once_at_the_start_then_crackle_only_under_the_pointer(self):
        app = SimpleNamespace(config={}, _bootcheck_report=_report("fail"))
        played = []
        memo = SimpleNamespace()
        with mock.patch.object(cues, "_player", lambda name, _app: played.append(name)):
            for i in range(64):
                forge_view.beat(memo, app, i % forge_art.LOOP, False, forge_view.heat(app, 1000.0 + i / 8.0))
            self.assertEqual(played, ["alarm"])
            del played[:]
            for i in range(64, 128):
                forge_view.beat(memo, app, i % forge_art.LOOP, True, forge_view.heat(app, 1000.0 + i / 8.0))
            self.assertGreaterEqual(played.count("crackle"), 4)
            self.assertGreaterEqual(played.count("alarm"), 2)
            self.assertFalse({"hammer", "hammer-b"} & set(played))
            app._bootcheck_report = _report("ok")
            del played[:]
            for i in range(128, 256):
                forge_view.beat(memo, app, i % forge_art.LOOP, True, forge_view.heat(app, 1000.0 + i / 8.0))
            self.assertEqual(played[0], "hiss")
            self.assertEqual(set(played[-4:]), {"hammer", "hammer-b"})

    def test_mute_silences_the_alarm(self):
        app = SimpleNamespace(config={"sound": {"cues": False}}, _bootcheck_report=_report("fail"))
        played = []
        with mock.patch.object(cues, "_player", lambda name, _app: played.append(name)):
            forge_view.heat(app, 1000.0)
            forge_view.beat(SimpleNamespace(), app, 0, True, forge_art.HOT)
        self.assertEqual(played, [])


class ChaosCost(unittest.TestCase):
    def test_steady_chaos_is_one_bounded_loop(self):
        app = SimpleNamespace(config={}, _bootcheck_report=_report("fail"))
        with mock.patch.object(cues, "_player", lambda *_: None):
            forge_view.heat(app, 900.0)
            keys = [forge_view.key(1000.0 + i / 60.0, forge_view.state(app), 2, forge_view.heat(app, 1000.0 + i / 60.0))
                    for i in range(60 * 8)]
        self.assertEqual(len(set(keys)), forge_art.LOOP)
        self.assertLessEqual(sum(a != b for a, b in zip(keys, keys[1:])), 8 * forge_view.FX_HZ)


class Floor(unittest.TestCase):
    def test_room_drawn_animated_clicked_and_heard(self):
        with tempfile.TemporaryDirectory() as data:
            proc = subprocess.run([sys.executable, str(ROOT / "tests" / "_forge_probe.py"), str(ROOT), data],
                                  cwd=ROOT, capture_output=True, text=True, timeout=120, shell=False)
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for name in ("forja on the floor", "titled", "animated", "steady inside a step", "hand on the forge",
                     "forge opens the start card", "bellows puff", "hover sounds the hammer", "tip says what it does",
                     "eight dwarves at work", "a failed check starts the chaos", "the alarm sounds once",
                     "the tip says something failed", "calm returns", "the bell starts a drill"):
            self.assertIn(f"ok {name}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
