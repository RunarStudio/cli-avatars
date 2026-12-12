"""MCP-CREATE.1: any MCP client creates rooms and characters; the avatar animation list comes from the drawing code. No Tk."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO))
sys.path.insert(0, str(REPO / "tools"))

import make_vault  # noqa: E402
import sprite_loader  # noqa: E402
from cli_avatars.app import ops  # noqa: E402
from cli_avatars.app import session_rooms as sr  # noqa: E402
from cli_avatars.app.custom_rooms import APOTHECARY, MAX_CUSTOM  # noqa: E402
from cli_avatars_mcp import avatars, create, guide  # noqa: E402
from events import CONTROL_VERBS, EventRejected  # noqa: E402
from registry import facade  # noqa: E402
from vault import layout, store  # noqa: E402

CELL = 16


def _sheet(path: Path, rows: int = 5, cols: int = 3, blank_rows: tuple[int, ...] = (), cell: int = CELL) -> Path:
    """A made-up placeholder sheet: one filled square per cell, transparent elsewhere; ``blank_rows`` left empty."""
    image = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 0))
    for r in range(rows):
        if r in blank_rows:
            continue
        for c in range(cols):
            square = Image.new("RGBA", (cell // 2, cell // 2), (40 * r % 255, 90, 160, 255))
            image.paste(square, (c * cell + cell // 4, r * cell + cell // 4))
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)
    return path


class _Vault(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        base = Path(temp.name)
        self.root = base / "vault"
        make_vault.make(self.root, "small", 7)
        self.brain = base / "brain"
        self.brain.mkdir()
        self.data = base / "data"
        self.data.mkdir()
        self.config = base / "config.json"
        self.config.write_text(json.dumps({"vault": {"root": str(self.root)}, "brain": {"root": str(self.brain)}}),
                               encoding="utf-8")
        self.kw = {"config_path": self.config, "directory": self.data}
        self.addCleanup(facade.use_vault, None)


class RequirementsTest(unittest.TestCase):
    def test_required_rows_are_the_rows_the_avatar_draws(self):
        spec = avatars.requirements()
        required = {row["row"]: row for row in spec["animations"] if row["required"]}
        self.assertEqual(set(required), set(sprite_loader.ANIM_ROW.values()))
        for status, row in sprite_loader.ANIM_ROW.items():
            self.assertIn(status, required[row]["statuses"])
            self.assertEqual(required[row]["name"], sprite_loader.ROW_NAMES[row])

    def test_names_match_the_loaders_own_sheet_report(self):
        image = Image.new("RGBA", (CELL * 2, CELL * 5), (0, 0, 0, 0))
        for r in range(5):
            image.paste(Image.new("RGBA", (4, 4), (200, 10, 10, 255)), (2, r * CELL + 2))
        report = sprite_loader.SpriteSheet(frame_w=CELL, image=image).debug_info()
        for row in avatars.requirements()["animations"]:
            if row["required"]:
                self.assertIn(f"row {row['row']}  [{row['name']:8s}]", report)

    def test_spec_names_the_sheet_layout_and_the_built_in_skins(self):
        spec = avatars.requirements()["sheet"]
        self.assertEqual(spec["format"], "PNG RGBA")
        self.assertEqual(spec["rows"], max(sprite_loader.ANIM_ROW.values()) + 1)
        self.assertIn("amongo", [s["id"] for s in avatars.requirements()["built_in_skins"]])


class ValidateTest(_Vault):
    def test_a_full_sheet_passes(self):
        _sheet(self.root / "3-Resources" / "Sprites" / "lantern-keeper.png")
        got = avatars.validate("3-Resources/Sprites/lantern-keeper.png", CELL, CELL, config_path=self.config)
        self.assertTrue(got["ok"], got)
        self.assertEqual(got["missing"], [])
        self.assertEqual([r["frames"] for r in got["rows"]][:5], [3] * 5)

    def test_a_sheet_missing_one_animation_names_it(self):
        _sheet(self.root / "3-Resources" / "Sprites" / "no-sit.png", blank_rows=(2,))
        got = avatars.validate("3-Resources/Sprites/no-sit.png", CELL, CELL, config_path=self.config)
        self.assertFalse(got["ok"])
        self.assertEqual(got["missing"], ["sit"])

    def test_too_few_rows_and_a_wrong_cell_size_are_problems(self):
        _sheet(self.root / "short.png", rows=3)
        got = avatars.validate("short.png", CELL, CELL, config_path=self.config)
        self.assertEqual(got["missing"], ["stand", "jump"])
        _sheet(self.root / "odd.png")
        got = avatars.validate("odd.png", CELL + 5, CELL, config_path=self.config)
        self.assertFalse(got["ok"])
        self.assertTrue(any("width" in p for p in got["problems"]), got)

    def test_a_sheet_in_the_brain_root_is_found(self):
        _sheet(self.brain / "sprites" / "scout.png")
        self.assertTrue(avatars.validate("sprites/scout.png", CELL, CELL, config_path=self.config)["ok"])

    def test_paths_outside_both_roots_are_refused(self):
        outside = _sheet(self.root.parent / "outside.png")
        for rel in ("../outside.png", str(outside), "~/x.png", "a/../../outside.png"):
            with self.subTest(rel=rel), self.assertRaises(EventRejected):
                avatars.validate(rel, CELL, CELL, config_path=self.config)

    def test_not_a_png_is_a_problem(self):
        (self.root / "notes.png").write_text("not an image", encoding="utf-8")
        got = avatars.validate("notes.png", CELL, CELL, config_path=self.config)
        self.assertFalse(got["ok"])


class CharacterTest(_Vault):
    def _card(self, slug: str) -> dict:
        note, _stamp = store.read(self.root / layout.RESOURCES / "People" / f"{slug}.md")
        return note.meta

    def test_a_built_in_skin_writes_the_card_with_its_role(self):
        got = create.character_create("Wren Hollow", "archivist", skin="forest_scout", **self.kw)
        self.assertTrue(got["created"], got)
        meta = self._card("wren-hollow")
        self.assertEqual((meta["skin"], meta["role"]), ("forest_scout", "archivist"))

    def test_a_valid_sheet_is_recorded_on_the_card(self):
        _sheet(self.root / "3-Resources" / "Sprites" / "tide-clerk.png")
        got = create.character_create("Tide Clerk", "scribe", sheet="3-Resources/Sprites/tide-clerk.png",
                                      frame_w=CELL, frame_h=CELL, **self.kw)
        self.assertTrue(got["created"], got)
        meta = self._card("tide-clerk")
        self.assertEqual(meta["sheet"], "3-Resources/Sprites/tide-clerk.png")
        self.assertEqual(meta["frame"], f"{CELL}x{CELL}")

    def test_a_sheet_that_fails_validation_is_refused_and_nothing_is_written(self):
        _sheet(self.root / "3-Resources" / "Sprites" / "no-jump.png", blank_rows=(4,))
        got = create.character_create("Moss Runner", "scout", sheet="3-Resources/Sprites/no-jump.png",
                                      frame_w=CELL, frame_h=CELL, **self.kw)
        self.assertFalse(got["created"])
        self.assertEqual(got["missing"], ["jump"])
        self.assertFalse((self.root / layout.RESOURCES / "People" / "moss-runner.md").exists())

    def test_skin_and_sheet_are_one_or_the_other(self):
        with self.assertRaises(EventRejected):
            create.character_create("Nobody", "none", **self.kw)
        with self.assertRaises(EventRejected):
            create.character_create("Both", "x", skin="amongo", sheet="a.png", frame_w=CELL, **self.kw)
        with self.assertRaises(EventRejected):
            create.character_create("Bad skin", "x", skin="not_a_skin", **self.kw)


class RoomCreateTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        base = Path(temp.name)
        self.data = base / "data"
        self.data.mkdir()
        self.config = base / "config.json"
        self.config.write_text("{}", encoding="utf-8")
        self.asked = []
        self.kw = {"config_path": self.config, "directory": self.data, "ask": self._ask}

    def _ask(self, directory, port, verb, timeout=2.0):
        self.asked.append(verb)
        return None

    def _model(self):
        return sr.SessionRooms(self.data / "ui" / "session_rooms.json")

    def _point(self, size="S"):
        return next(p for p in self._model().points()[0]["points"] if not self._model().plan_room(size, APOTHECARY, p))

    def test_a_room_is_built_in_the_apps_room_file(self):
        got = create.room_create("Map Room", "S", "ember-hall", APOTHECARY, self._point(), **self.kw)
        self.assertTrue(got["created"], got)
        rooms = self._model().rooms
        self.assertEqual([(r.name, r.size, r.skin) for r in rooms], [("Map Room", "S", "ember-hall")])
        self.assertEqual(self.asked, ["rooms_reload"])

    def test_bad_size_name_and_skin_are_refused_with_the_options(self):
        for args in (("Map Room", "XL", "ember-hall"), ("../x", "S", "ember-hall"), ("Map Room", "S", "nope")):
            with self.subTest(args=args):
                got = create.room_create(*args, APOTHECARY, self._point(), **self.kw)
                self.assertFalse(got["created"])
                self.assertTrue(got["why"])
                self.assertEqual(got["sizes"], ["S", "M", "L"])
                self.assertIn("ember-hall", got["skins"])
        self.assertEqual(self._model().rooms, [])

    def test_a_missing_point_lists_the_free_points(self):
        got = create.room_create("Map Room", "S", "ember-hall", APOTHECARY, "", **self.kw)
        self.assertFalse(got["created"])
        self.assertIn(APOTHECARY, [row["id"] for row in got["points"]])

    def test_the_apps_cap_of_built_rooms_holds(self):
        made = 0
        for n in range(MAX_CUSTOM + 2):
            model = self._model()
            spots = [(row["id"], p) for row in model.points() for p in row["points"]
                     if not model.plan_room("S", row["id"], p)]
            if not spots:
                break
            at, point = spots[0]
            got = create.room_create(f"Room {n}", "S", "ember-hall", at, point, **self.kw)
            made += got["created"]
        self.assertEqual(made, MAX_CUSTOM)
        got = create.room_create("One More", "S", "ember-hall", APOTHECARY, "n1", **self.kw)
        self.assertFalse(got["created"])
        self.assertIn(str(MAX_CUSTOM), got["why"])

    def test_vault_on_points_at_room_new(self):
        root = Path(tempfile.mkdtemp())
        self.addCleanup(lambda: __import__("shutil").rmtree(root, ignore_errors=True))
        (root / "CLAUDE.md").write_text("x", encoding="utf-8")
        (root / "CONTEXT.md").write_text("x", encoding="utf-8")
        self.config.write_text(json.dumps({"vault": {"root": str(root)}}), encoding="utf-8")
        got = create.room_create("Map Room", "S", "ember-hall", APOTHECARY, self._point(), **self.kw)
        self.assertFalse(got["created"])
        self.assertIn("room_new", got["why"])


class RoomsReloadTest(unittest.TestCase):
    def test_the_running_app_rereads_rooms_another_process_built(self):
        self.assertIn("rooms_reload", CONTROL_VERBS)
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "ui" / "session_rooms.json"
            app = type("App", (), {})()
            app._session_rooms = sr.SessionRooms(path)
            other = sr.SessionRooms(path)
            point = next(p for p in other.points()[0]["points"] if not other.plan_room("S", APOTHECARY, p))
            self.assertEqual(other.add_room("Map Room", "", "S", "ember-hall", APOTHECARY, point), "")
            reply = ops.Control(app, Path(temp)).handle("rooms_reload")
            self.assertTrue(reply["ok"], reply)
            self.assertEqual([r.name for r in app._session_rooms.rooms], ["Map Room"])


class GuideTest(unittest.TestCase):
    def test_guide_has_the_create_sections_and_the_generated_animation_table(self):
        names = guide.names()
        for tool in ("room_create", "character_create", "avatar_requirements", "avatar_validate"):
            self.assertIn(tool, names)
        text = guide.render({})
        self.assertIn("## Create a room", text)
        self.assertIn("## Create a character", text)
        for row in avatars.requirements()["animations"]:
            if row["required"]:
                self.assertIn(f"| {row['row']} | {row['name']} |", text)

    def test_the_character_steps_run_in_the_safe_order(self):
        text = guide.render({})
        section = text[text.index("## Create a character"):]
        order = [section.index(f"`{t}`") for t in ("avatar_requirements", "avatar_validate", "character_create")]
        self.assertEqual(order, sorted(order))


if __name__ == "__main__":
    unittest.main()
