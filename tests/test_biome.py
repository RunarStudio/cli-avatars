"""DUNGEON-MAP.7: a project's ``biome:`` key dresses its XL room (cementerio first); no key or an unknown one draws
today's room; props keep off doors and walked tiles; same vault, same graveyard.

Pure parts here, no tkinter in-process; the Tk floor runs in a child process (``_biome_probe.py``).
"""

import io
import shutil
import subprocess  # noqa: TID251  # the Tk floor runs in a child, like test_forge
import sys
import tempfile
import unittest
import wave
from pathlib import Path

import numpy as np

from cli_avatars.app import biome, cues, grave_art, map_props, map_tree, vault_atelier
from cli_avatars.app import room_place as rp
from cli_avatars.app.room_floor import Plan

ROOT = Path(__file__).resolve().parent.parent
T = map_tree.Task
TASKS = [T("Paint the lantern", "paint-the-lantern", "faro", "", 500), T("Oil the gate", "oil-the-gate", "faro", "", 1500),
         T("Count the steps", "count-the-steps", "faro", "", 4000), T("Rake the beds", "rake-the-beds", "huerto", "", 200),
         T("Sweep", "sweep", "", "", 100)]
PROJECTS = ["faro", "huerto"]


def _layout(biomes=None):
    return vault_atelier.layout(TASKS, None, PROJECTS, None, biomes)


def _room(layout, name="faro"):
    return next(r for r in layout["rooms"] if r["name"] == name)


def _vault(context: str | None) -> Path:
    from vault import layout as vault_layout

    root = Path(tempfile.mkdtemp())
    vault_layout.create(root)
    folder = root / "1-Projects" / "faro"
    (folder / "tasks").mkdir(parents=True)
    (folder / "tasks" / "plan.md").write_text("---\ntitle: Plan\nstatus: doing\n---\n", encoding="utf-8")
    if context is not None:
        (folder / "CONTEXT.md").write_text(context, encoding="utf-8")
    return root


class Key(unittest.TestCase):
    def tearDown(self):
        rp.configure(None)

    def _read(self, context):
        root = _vault(context)
        self.addCleanup(shutil.rmtree, root, True)
        return root, biome.read(root, ["faro", "nowhere"])

    def test_the_project_note_names_its_biome(self):
        self.assertEqual(self._read("---\ntype: project\nbiome: cementerio\n---\n# Faro\n")[1], {"faro": "cementerio"})
        self.assertEqual(self._read("---\nbiome: ' Cementerio '\n---\n")[1], {"faro": "cementerio"})

    def test_no_key_an_unknown_key_or_no_note_is_no_biome(self):
        for context in ("---\ntype: project\n---\n", "---\nbiome: lava\n---\n", "---\nbiome: [a, b]\n---\n",
                        "# Faro\nno frontmatter\n", None):
            self.assertEqual(self._read(context)[1], {}, context)

    def test_the_open_map_dresses_the_room_from_the_vault(self):
        root, _found = self._read("---\nbiome: cementerio\n---\n")
        room = _room(vault_atelier.AtelierRooms(root).layout(100.0))
        self.assertEqual((room["kind"], room["biome"]), ("project", "cementerio"))
        self.assertTrue(room["biome_props"])
        root, _found = self._read("---\nbiome: lava\n---\n")
        self.assertNotIn("biome", _room(vault_atelier.AtelierRooms(root).layout(100.0)))

    def test_the_open_map_follows_the_note(self):
        root, _found = self._read("---\ntype: project\n---\n")
        rooms = vault_atelier.AtelierRooms(root)
        first = rooms.layout(100.0)
        self.assertNotIn("biome", _room(first))
        self.assertIs(rooms.layout(200.0), first)
        (root / "1-Projects" / "faro" / "CONTEXT.md").write_text("---\nbiome: cementerio\n---\n", encoding="utf-8")
        dressed = rooms.layout(300.0)
        self.assertEqual(_room(dressed)["biome"], "cementerio")
        self.assertEqual(_room(dressed)["origin"], _room(first)["origin"])
        self.assertIs(rooms.layout(400.0), dressed)


class Fallback(unittest.TestCase):
    def test_no_biome_or_an_unknown_one_is_today_s_map(self):
        today = vault_atelier.layout(TASKS, None, PROJECTS)
        for biomes in (None, {}, {"faro": "lava"}, {"nowhere": "cementerio"}):
            self.assertEqual(_layout(biomes), today, biomes)

    def test_a_biome_only_adds_to_its_own_room(self):
        today, dressed = _layout(), _layout({"faro": "cementerio"})
        self.assertEqual(len(today["rooms"]), len(dressed["rooms"]))
        for old, new in zip(today["rooms"], dressed["rooms"], strict=True):
            if new["name"] == "faro":
                self.assertEqual({k: v for k, v in new.items() if not k.startswith("biome")}, old)
            else:
                self.assertEqual(new, old)
        self.assertEqual([r["name"] for r in biome.rooms(dressed)], ["faro"])
        self.assertEqual(biome.rooms(today), [])


class Props(unittest.TestCase):
    def setUp(self):
        self.layout = _layout({"faro": "cementerio", "huerto": "cementerio"})

    def test_a_graveyard_has_its_pieces(self):
        for room in biome.rooms(self.layout):
            kinds = {p["piece"].split(":")[0] for p in room["biome_props"]}
            self.assertLessEqual({"stone", "fence", "tree", "lantern", "crypt"}, kinds, room["name"])
            self.assertTrue(5 <= len(kinds) <= 8, kinds)
            self.assertGreaterEqual(sum(p["piece"].startswith("stone") for p in room["biome_props"]), 6)

    def test_props_keep_off_doors_and_walked_tiles(self):
        plan = Plan.from_layout(self.layout)
        doors = [(int(p[0]), int(p[1])) for d in plan.doors for p in d.path]
        for room in biome.rooms(self.layout):
            (u0, v0), (w, h) = room["origin"], room["size"]
            walked = biome.walked(plan, room)
            self.assertTrue(walked and walked <= map_props.walked(plan, room["name"]), room["name"])
            for prop in room["biome_props"]:
                for du, dv in biome.tiles(prop):
                    u, v = u0 + du, v0 + dv
                    self.assertNotIn((u, v), walked, prop)
                    self.assertTrue(all(abs(u - a) + abs(v - b) > 1 for a, b in doors), prop)
                    if not prop["piece"].startswith("crypt"):  # the crypt stands in the back wall
                        self.assertTrue(1 <= du < w and 1 <= dv < h, prop)
            self.assertTrue(room["biome_path"], room["name"])
            for au, av, bu, bv in room["biome_path"]:
                for k in range(21):
                    u, v = u0 + au + (bu - au) * k / 20, v0 + av + (bv - av) * k / 20
                    self.assertIn((int(u // 1), int(v // 1)), walked, (au, av, bu, bv))

    def test_the_same_map_draws_the_same_graveyard(self):
        again = _layout({"faro": "cementerio", "huerto": "cementerio"})
        self.assertEqual(again, self.layout)
        faro, huerto = (_room(self.layout, n)["biome_props"] for n in ("faro", "huerto"))
        self.assertNotEqual([p["piece"] for p in faro], [p["piece"] for p in huerto])

    def test_no_idle_object_lands_in_it(self):
        from cli_avatars.app import idle_props

        names = [r["name"] for r in idle_props._rooms(self.layout)]
        self.assertNotIn("faro", names)
        self.assertIn("faro", [r["name"] for r in idle_props._rooms(_layout())])


class Art(unittest.TestCase):
    def setUp(self):
        self.layout = _layout({"faro": "cementerio"})
        self.room = _room(self.layout)

    def _plain(self):
        from PIL import Image

        x, y, w, h = grave_art.box_at(self.room)
        plain = Image.new("RGBA", (w + 40, h + 40), (70, 60, 110, 255))
        plain.info["origin"] = (x - 20, y - 20)
        return plain

    def test_stamp_turns_the_floor_to_earth_and_stands_the_stones(self):
        from PIL import Image

        plain = self._plain()
        before = np.asarray(plain).astype(int)
        self.assertEqual(grave_art.stamp(plain, self.layout), 1)
        px = np.asarray(plain).astype(int)
        changed = (px != before).any(axis=-1)
        self.assertGreater(int(changed.sum()), 20000)
        green = changed & (px[..., 1] > px[..., 0] + 6) & (px[..., 1] >= px[..., 2] - 12)
        self.assertGreater(int(green.sum()), 4000)
        pale = (px[..., 0] > 150) & (px[..., 2] > 170) & (abs(px[..., 0] - px[..., 1]) < 14)
        self.assertGreater(int(pale.sum()), 60)
        self.assertEqual(grave_art.stamp(Image.new("RGBA", (8, 8)), _layout()), 0)

    def test_stamp_is_the_same_every_time(self):
        a, b = self._plain(), self._plain()
        grave_art.stamp(a, self.layout)
        grave_art.stamp(b, _layout({"faro": "cementerio"}))
        self.assertEqual(a.tobytes(), b.tobytes())

    def test_fog_drifts_and_lanterns_flicker_in_a_loop(self):
        spec = biome.spec(self.room)
        frames = [np.asarray(grave_art.fx(spec, step)).astype(int) for step in range(grave_art.LOOP)]
        self.assertGreater(len({f.tobytes() for f in frames}), grave_art.LOOP * 3 // 4)
        self.assertIs(grave_art.fx(spec, grave_art.LOOP + 3), grave_art.fx(spec, 3))
        fog = [int(((f[..., 3] > 0) & (f[..., 3] < 120) & (f[..., 2] > f[..., 0])).sum()) for f in frames]
        self.assertGreater(min(fog), 1500)
        warm = [int(((f[..., 0] > 240) & (f[..., 1] > 150) & (f[..., 2] < 170) & (f[..., 3] > 0)).sum()) for f in frames]
        self.assertGreater(min(warm), 4)
        self.assertGreater(len(set(warm)), 2)
        self.assertEqual(frames[0].shape[:2], grave_art.box_at(self.room)[:1:-1])


class Sound(unittest.TestCase):
    def test_cues_are_soft_short_wavs(self):
        for name in ("grave-wind", "grave-owl"):
            with wave.open(io.BytesIO(cues.wav(name))) as clip:
                frames = np.frombuffer(clip.readframes(clip.getnframes()), dtype=np.int16)
                self.assertLess(clip.getnframes() / clip.getframerate(), 3.2, name)
            self.assertTrue(1500 < int(np.abs(frames).max()) < 16000, (name, int(np.abs(frames).max())))


class Floor(unittest.TestCase):
    def test_tk_floor(self):
        with tempfile.TemporaryDirectory() as data:
            run = subprocess.run([sys.executable, str(ROOT / "tests" / "_biome_probe.py"), str(ROOT), data],
                                 capture_output=True, text=True, timeout=120)
        if run.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        for name in ("graveyard on the floor", "steady inside a step", "animated", "quiet with the pointer away",
                     "hover sounds the wind", "no layer without a biome"):
            self.assertIn(f"ok {name}", run.stdout)


if __name__ == "__main__":
    unittest.main()
