"""Room titles: extruded pixel letters on the rooms' isometric line, one image per (words, scale), one sample room."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.app import room_title  # noqa: E402
from cli_avatars.app.throne_px import col  # noqa: E402


def _ink(image, colours) -> list[tuple[int, int]]:
    want = {(*col(c), 255) for c in colours}
    px = image.load()
    return [(x, y) for y in range(image.height) for x in range(image.width) if px[x, y] in want]


class Words(unittest.TestCase):
    def test_letters_are_upper_case_without_accents_and_keep_the_enye(self):
        self.assertEqual(room_title.letters("Señales  de canción ☂ 7"), "SEÑALES DE CANCION 7")

    def test_a_title_is_one_row_or_two_even_rows_and_a_long_one_ends_in_dots(self):
        self.assertEqual(room_title.wrap("PAINT THE WINDOW 7"), ["PAINT THE WINDOW 7"])
        self.assertEqual(room_title.wrap("PAINT THE WINDOW 7", 12), ["PAINT THE", "WINDOW 7"])
        rows = room_title.wrap("SORT THE WHOLE MADE-UP PANTRY BY COLOUR AND SIZE")
        self.assertEqual(len(rows), 2)
        self.assertTrue(rows[1].endswith("...") and all(len(r) <= room_title.CHARS for r in rows), rows)

    def test_the_title_is_the_cards_project_and_title_else_the_room_name(self):
        room = {"name": "Paint the window 7", "session": "task:paint-the-window-7"}
        cards = [{"topic": "task:paint-the-window-7", "project": "piano", "title": "Paint the window 7"}]
        self.assertEqual(room_title.words(room, cards), ("piano", "Paint the window 7"))
        self.assertEqual(room_title.words({"name": "Atelier", "session": "atelier"}, cards), ("", "Atelier"))

    def test_only_the_sample_room_is_titled(self):
        layout = {"rooms": [{"name": "Atelier", "kind": "main", "session": "atelier"},
                            {"name": "~task-0", "corridor": True, "session": "task:a"},
                            {"name": "A", "kind": "task", "session": "task:a"},
                            {"name": "B", "kind": "task", "session": "task:b"}]}
        self.assertEqual([r["name"] for r in room_title.rooms(layout)], ["A"])
        self.assertEqual([r["name"] for r in room_title.rooms({"rooms": layout["rooms"][:1]})], ["Atelier"])


class Image(unittest.TestCase):
    def test_the_letters_stand_on_the_two_to_one_line_with_a_body_behind_and_a_glow(self):
        image = room_title.title_image("piano", "Lantern")
        face = _ink(image, room_title.FACE[:1])  # the letters' top band; the rail's caps use another step
        left = min(face, key=lambda p: p[0])
        right = max(face, key=lambda p: p[0])
        run = right[0] - left[0]
        tops = {x: min(y for fx, y in face if fx == x) for x in (left[0], right[0])}
        self.assertGreater(run, 100)
        self.assertAlmostEqual((tops[right[0]] - tops[left[0]]) / run, 0.5, delta=0.12)
        self.assertGreater(len(_ink(image, [room_title.TOP])), 100, "no block depth")
        self.assertTrue(_ink(image, [room_title.KICK]), "no line above")
        glow = sorted({a for *rgb, a in image.getdata() if tuple(rgb) == col(room_title.GLOW)})
        self.assertEqual(glow, sorted(alpha for _, alpha in room_title.BANDS))

    def test_a_long_title_drops_to_the_small_letters_and_scale_keeps_the_pixels(self):
        short = room_title.title_image("", "Atelier")
        long = room_title.title_image("", "Sort the whole made-up pantry by colour")
        self.assertLess(long.height, short.height * 3)
        twice = room_title.title_image("", "Atelier", 2)
        self.assertEqual(twice.size, (short.width * 2, short.height * 2))
        self.assertEqual(twice.resize(short.size, 0).tobytes(), short.tobytes())


if __name__ == "__main__":
    unittest.main()
