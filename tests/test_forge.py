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
        self.assertEqual(set(self.doors), {"tasks", "forge", "forge:bellows", "forge:embers"})
        for name in ("forge", "forge:bellows", "forge:embers"):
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
        frames = [np.asarray(forge_art.fx(step, -1, -1)).astype(int) for step in range(forge_art.STEPS)]
        self.assertEqual(len({f.tobytes() for f in frames}), forge_art.STEPS)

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
        for name in ("hammer", "hammer-b", "bellows", "lava"):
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
        self.assertEqual(len(set(keys)), forge_art.STEPS)
        self.assertEqual(forge_view.key(1000.01, state, 2), forge_view.key(1000.02, state, 2))
        changes = sum(a != b for a, b in zip(keys, keys[1:]))
        self.assertLessEqual(changes, 6 * forge_view.FX_HZ)


class Floor(unittest.TestCase):
    def test_room_drawn_animated_clicked_and_heard(self):
        with tempfile.TemporaryDirectory() as data:
            proc = subprocess.run([sys.executable, str(ROOT / "tests" / "_forge_probe.py"), str(ROOT), data],
                                  cwd=ROOT, capture_output=True, text=True, timeout=120, shell=False)
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for name in ("forja on the floor", "titled", "animated", "steady inside a step", "hand on the forge",
                     "forge opens the start card", "bellows puff", "hover sounds the hammer", "tip says what it does"):
            self.assertIn(f"ok {name}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
