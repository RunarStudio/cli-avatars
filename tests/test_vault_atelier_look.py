"""T2541: with a vault on, the Dungeon's one room is the ATELIER.1 backroom, not a generic room. No Tk."""

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.app import idle_props, vault_atelier  # noqa: E402
from cli_avatars.app.dungeon_rooms import RoomsPainter, compose, load_manifest  # noqa: E402


class AtelierLookTest(unittest.TestCase):
    def setUp(self):
        self.layout = vault_atelier.layout()
        self.room = self.layout["rooms"][0]
        self.pieces = [i["piece"] for i in self.room["structure"]]

    def test_the_room_keeps_its_size_and_wears_the_atelier_kit_props(self):
        self.assertEqual(self.room["size"], list(vault_atelier.SIZE))
        self.assertTrue(self.room.get("atelier"))
        self.assertGreaterEqual(self.pieces.count("o30-estante-de-pociones"), 2)
        for piece in ("o16-estanteria", "o14-mesa-con-vela", "o27-caja-de-madera", "o28-frasco-rojo",
                      "o29-botella-azul", "b23-antorcha-izq", "b24-antorcha-der"):
            self.assertIn(piece, self.pieces)

    def test_no_generic_props_well_rack_long_table_or_bench(self):
        for piece in ("o13-mesa-larga", "o15-banco", "o10-atril-con-grimorio"):
            self.assertNotIn(piece, self.pieces)
        self.assertEqual(idle_props.place(self.layout), [])
        self.assertEqual(idle_props.tables(self.layout), {})

    def test_the_code_drawn_atelier_pieces_are_stamped_into_the_room(self):
        from cli_avatars.app import atelier_stamp

        self.assertEqual({name for name, _at in atelier_stamp.PLACES},
                         {"rug", "desk", "easel", "plant", "scrolls", "sketches", "sketch"})
        plain = compose(self.layout, load_manifest())
        shown = RoomsPainter(source=lambda: self.layout).base()
        self.assertEqual(plain.size, shown.size)
        self.assertNotEqual(plain.tobytes(), shown.tobytes())
        self.assertEqual(atelier_stamp.stamp_ateliers(plain.copy(), {"rooms": [dict(self.room, atelier=False)]}), 0)

    def test_the_middle_of_the_floor_stays_free_for_the_avatars(self):
        w, h = self.room["size"]
        props = {tuple(i["at"]) for i in self.room["structure"] if i["piece"].startswith("o")}
        middle = {(u, v) for u in range(w // 2 - 2, w // 2 + 2) for v in range(h // 2 - 1, h // 2 + 2)}
        self.assertFalse(props & middle)


if __name__ == "__main__":
    unittest.main()
