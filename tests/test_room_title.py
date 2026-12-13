"""Room titles: extruded pixel letters on the rooms' isometric line, one image per (words, scale), every room."""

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

    def test_every_room_is_titled_and_no_corridor(self):
        layout = {"rooms": [{"name": "Atelier", "kind": "main", "session": "atelier"},
                            {"name": "~task-0", "corridor": True, "session": "task:a"},
                            {"name": "A", "kind": "task", "session": "task:a"},
                            {"name": "B", "kind": "task", "session": "task:b"}]}
        self.assertEqual([r["name"] for r in room_title.rooms(layout)], ["Atelier", "A", "B"])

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


class Place(unittest.TestCase):
    @staticmethod
    def _clear(cover, body, at) -> bool:
        from PIL import ImageChops

        under = cover.crop((at[0], at[1], at[0] + body.width, at[1] + body.height))
        return ImageChops.multiply(under, body).getbbox() is None

    def test_the_body_is_the_letters_and_rim_without_the_glow(self):
        image = room_title.title_image("piano", "Lantern")
        body = room_title.body(image)
        solid = sum(1 for a in image.getchannel("A").getdata() if a == 255)
        self.assertEqual(sum(1 for v in body.getdata() if v), solid)
        self.assertLess(solid, sum(1 for a in image.getchannel("A").getdata() if a))

    def test_a_title_moves_off_the_floors_and_off_the_titles_placed_before_it(self):
        from PIL import Image as PILImage

        cover = PILImage.new("L", (500, 400), 0)
        cover.paste(255, (100, 100, 260, 170))
        body = PILImage.new("L", (60, 30), 255)
        got = room_title.place(cover, [("on floor", (110, 110), body), ("same spot", (110, 110), body),
                                       ("clear", (10, 300), body)])
        self.assertEqual(got["clear"], (10, 300))
        self.assertTrue(self._clear(cover, body, got["on floor"]), got)
        self.assertTrue(self._clear(cover, body, got["same spot"]), got)
        a, b = got["on floor"], got["same spot"]
        self.assertFalse(a[0] < b[0] + 60 and b[0] < a[0] + 60 and a[1] < b[1] + 30 and b[1] < a[1] + 30, got)

    def test_a_title_with_no_free_spot_is_left_out_never_stacked(self):
        from PIL import Image as PILImage

        body = PILImage.new("L", (60, 30), 255)
        cover = PILImage.new("L", (40, 40), 255)
        cover = cover.resize((2000, 2000))
        got = room_title.place(cover, [("boxed in", (900, 900), body)])
        self.assertNotIn("boxed in", got)

    def test_strips_follow_the_slant_so_a_plate_above_the_letters_stays_free(self):
        image = room_title.title_image("", "Paint the window 7")
        strips = room_title.strips(room_title.body(image), 1)
        self.assertGreater(len(strips), 3)
        box_area = image.width * image.height
        self.assertLess(sum((r - x) * (b - y) for x, y, r, b in strips), box_area * 0.7)


if __name__ == "__main__":
    unittest.main()
