"""Room titles: a room's name and task as extruded pixel letters on the rooms' isometric plane, floating in the
dark beside its front wall.

The letters are a 5x7 pixel face drawn here, sheared along the wall's 2:1 line, with a block depth, a lit top
bevel, a dark rim and a banded torch glow. One image per (words, scale), cached: an idle frame writes nothing.
Every room gets one; ``place`` seats each in the dark, clear of the floors, the door signs and the titles before it.
"""

from __future__ import annotations

import sys
import unicodedata

from cli_avatars.app import still
from cli_avatars.app.throne_px import INKC, col, mix

TAG = "room-title"
BIG, SMALL = 3, 1  # letter pixel size of a title that fits two rows of 12 (else 2) and of the line above it
CHARS = 18
ROW = 12  # letter pixels from one row's top to the next
DEPTH = 2
PAD = 7
DROP = 14  # px under the front wall's foot, at 1x
GAP = 4  # px kept free around floors, signs and other titles, at 1x
MARGIN = 400  # px of dark around the map a title may use, at 1x
STRIP = 8  # px wide columns of a title's outline for the nameplates to keep clear of, at 1x
FACE = ("#fff3c4", "#ffd978", "#f4b13c", "#d9822b")  # top to bottom
TOP, SIDE = "#8a4a1c", "#4a2214"  # the body, from its far end to the face
KICK, KICK_TOP, KICK_SIDE = "#c9b8ff", "#6a58b8", "#3d2f78"
RAIL, RAIL_HI, RAIL_TOP, RAIL_SIDE = "#6f5ca6", "#a898e0", "#4a3a74", "#2a1f4a"
GLOW = "#ffa63c"
BANDS = ((0.30, 78), (0.14, 44), (0.05, 20))  # blurred cover to glow alpha

GLYPHS = {
    "A": "01110 10001 10001 11111 10001 10001 10001", "B": "11110 10001 10001 11110 10001 10001 11110",
    "C": "01110 10001 10000 10000 10000 10001 01110", "D": "11110 10001 10001 10001 10001 10001 11110",
    "E": "11111 10000 10000 11110 10000 10000 11111", "F": "11111 10000 10000 11110 10000 10000 10000",
    "G": "01110 10001 10000 10111 10001 10001 01111", "H": "10001 10001 10001 11111 10001 10001 10001",
    "I": "01110 00100 00100 00100 00100 00100 01110", "J": "00111 00010 00010 00010 00010 10010 01100",
    "K": "10001 10010 10100 11000 10100 10010 10001", "L": "10000 10000 10000 10000 10000 10000 11111",
    "M": "10001 11011 10101 10101 10001 10001 10001", "N": "10001 11001 10101 10011 10001 10001 10001",
    "O": "01110 10001 10001 10001 10001 10001 01110", "P": "11110 10001 10001 11110 10000 10000 10000",
    "Q": "01110 10001 10001 10001 10101 10010 01101", "R": "11110 10001 10001 11110 10100 10010 10001",
    "S": "01111 10000 10000 01110 00001 00001 11110", "T": "11111 00100 00100 00100 00100 00100 00100",
    "U": "10001 10001 10001 10001 10001 10001 01110", "V": "10001 10001 10001 10001 10001 01010 00100",
    "W": "10001 10001 10001 10101 10101 11011 10001", "X": "10001 10001 01010 00100 01010 10001 10001",
    "Y": "10001 10001 01010 00100 00100 00100 00100", "Z": "11111 00001 00010 00100 01000 10000 11111",
    "Ñ": "01110 00000 10001 11001 10101 10011 10001",
    "0": "01110 10001 10011 10101 11001 10001 01110", "1": "00100 01100 00100 00100 00100 00100 01110",
    "2": "01110 10001 00001 00010 00100 01000 11111", "3": "11110 00001 00001 01110 00001 00001 11110",
    "4": "00010 00110 01010 10010 11111 00010 00010", "5": "11111 10000 11110 00001 00001 10001 01110",
    "6": "00110 01000 10000 11110 10001 10001 01110", "7": "11111 00001 00010 00100 01000 01000 01000",
    "8": "01110 10001 10001 01110 10001 10001 01110", "9": "01110 10001 10001 01111 00001 00010 01100",
    "-": "00000 00000 00000 11111 00000 00000 00000", ".": "00000 00000 00000 00000 00000 01100 01100",
    ",": "00000 00000 00000 00000 01100 00100 01000", ":": "00000 01100 01100 00000 01100 01100 00000",
    "!": "00100 00100 00100 00100 00100 00000 00100", "?": "01110 10001 00001 00010 00100 00000 00100",
    "/": "00001 00001 00010 00100 01000 10000 10000", "&": "01100 10010 10100 01000 10101 10010 01101",
    "+": "00000 00100 00100 11111 00100 00100 00000", "#": "01010 01010 11111 01010 11111 01010 01010",
    "'": "00100 00100 01000 00000 00000 00000 00000", "(": "00010 00100 01000 01000 01000 00100 00010",
    ")": "01000 00100 00010 00010 00010 00100 01000", "_": "00000 00000 00000 00000 00000 00000 11111",
}


def letters(text: object) -> str:
    """``text`` in the face's letters: upper case, accents dropped (Ñ kept), anything else a space."""
    out = []
    for ch in str(text or "").upper():
        if ch not in GLYPHS:
            ch = unicodedata.normalize("NFD", ch)[0]
        out.append(ch if ch in GLYPHS else " ")
    return " ".join("".join(out).split())


def wrap(text: str, chars: int = CHARS) -> list[str]:
    """One row of ``chars``, else two of even length; what does not fit ends in three dots."""
    if len(text) <= chars:
        return [text] if text else []
    words = text.split()
    cuts = [(" ".join(words[:n]), " ".join(words[n:])) for n in range(1, len(words))]
    fits = [c for c in cuts if len(c[0]) <= chars and len(c[1]) <= chars]
    if fits:
        return list(min(fits, key=lambda c: abs(len(c[0]) - len(c[1]))))
    first = max((c[0] for c in cuts if len(c[0]) <= chars), key=len, default=text[:chars])
    rest = text[len(first):].strip()
    return [first, rest[:chars - 3].rstrip() + "..."]


def _mask(rows: list[str], k: int):
    """The rows as a 1-bit cover, ``k`` px per letter pixel, a letter pixel between letters, ``ROW`` from row to row."""
    from PIL import Image

    width = max((len(r) * 6 - 1 for r in rows), default=1) * k
    out = Image.new("L", (max(1, width), max(1, (len(rows) * ROW - ROW + 7) * k)), 0)
    for n, row in enumerate(rows):
        for i, ch in enumerate(row):
            for y, bits in enumerate(GLYPHS.get(ch, "").split()):
                for x, bit in enumerate(bits):
                    if bit == "1":
                        out.paste(255, ((i * 6 + x) * k, (n * ROW + y) * k, (i * 6 + x + 1) * k, (n * ROW + y + 1) * k))
    return out


def _lit(mask, ramp, k: int):
    """``mask`` coloured down ``ramp`` per letter row, each stroke's top edge a step lighter and its foot a step darker."""
    from PIL import Image

    out = Image.new("RGBA", mask.size, (0, 0, 0, 0))
    src, dst = mask.load(), out.load()
    for y in range(mask.height):
        row = (y // k) % ROW
        base = col(ramp[min(len(ramp) - 1, row * len(ramp) // 7)])
        for x in range(mask.width):
            if not src[x, y]:
                continue
            ink = base
            if y == 0 or not src[x, y - 1]:
                ink = mix(base, "#ffffff", 0.55)
            elif y + 1 == mask.height or not src[x, y + 1]:
                ink = mix(base, SIDE, 0.45)
            dst[x, y] = (*ink, 255)
    return out


def _stand(image):
    """``image`` sheared down the wall's 2:1 line: one px lower every two px to the right."""
    from PIL import Image

    return image.transform((image.width, image.height + image.width // 2), Image.AFFINE, (1, 0, 0, -0.5, 1, 0),
                           Image.NEAREST)


def _block(face, far, near, depth: int):
    """``face`` with ``depth`` steps of body behind it, up and to the right, shaded from ``far`` to ``near``."""
    from PIL import Image

    cover = face.getchannel("A")
    out = Image.new("RGBA", (face.width + 2 * depth, face.height + depth), (0, 0, 0, 0))
    for i in range(depth, 0, -1):
        out.paste((*mix(near, far, i / depth), 255), (2 * i, depth - i), cover)
        out.paste((*mix(near, far, i / depth), 255), (2 * i - 1, depth - i), cover)
    out.alpha_composite(face, (0, depth))
    return out


def title_image(kicker: object, title: object, scale: int = 1):
    """The title block as a PIL image: ``kicker`` small above, ``title`` big, a rail under them."""
    from PIL import Image, ImageFilter

    k, rows = BIG, wrap(letters(title), CHARS * 2 // BIG)
    if not rows or rows[-1].endswith("..."):
        k, rows = 2, wrap(letters(title)) or [" "]
    big = _mask(rows, k)
    small = _mask([letters(kicker)[:CHARS * 2]], SMALL) if letters(kicker) else None
    top = small.height + 5 if small else 0
    width = max(big.width, small.width if small else 0) + 4
    flat = Image.new("RGBA", (width, top + big.height + 6), (0, 0, 0, 0))
    flat.alpha_composite(_lit(big, FACE, k), (0, top))
    rail = Image.new("RGBA", (width, 2), (*col(RAIL), 255))
    rail.paste((*col(RAIL_HI), 255), (0, 0, width, 1))
    for x in (0, width - 2):
        rail.paste((*col(FACE[1]), 255), (x, 0, x + 2, 2))
    body = _block(_stand(flat), TOP, SIDE, DEPTH)
    low = _block(_stand(_under(rail, flat.height - 2, width)), RAIL_TOP, RAIL_SIDE, DEPTH)
    body.alpha_composite(low)
    if small:
        body.alpha_composite(_block(_stand(_under(_lit(small, (KICK,), SMALL), 0, width)), KICK_TOP, KICK_SIDE, 1),
                             (0, DEPTH - 1))
    out = Image.new("RGBA", (body.width + 2 * PAD, body.height + 2 * PAD), (0, 0, 0, 0))
    cover = Image.new("L", out.size, 0)
    cover.paste(body.getchannel("A"), (PAD, PAD))
    soft = cover.filter(ImageFilter.GaussianBlur(4))
    for share, alpha in reversed(BANDS):
        out.paste((*col(GLOW), alpha), (0, 0), soft.point(lambda v, s=share: 255 if v >= s * 255 else 0))
    out.paste((*col(INKC), 255), (0, 0), cover.filter(ImageFilter.MaxFilter(3)))
    out.alpha_composite(body, (PAD, PAD))
    return out if scale <= 1 else out.resize((out.width * scale, out.height * scale), Image.NEAREST)


def _under(image, y: int, width: int):
    """``image`` on an empty strip ``width`` wide, ``y`` px down, so it shears with the rest."""
    from PIL import Image

    out = Image.new("RGBA", (width, y + image.height), (0, 0, 0, 0))
    out.alpha_composite(image, (0, y))
    return out


def rooms(layout: dict | None) -> list[dict]:
    """The rooms that get a title: every room but the corridors."""
    return [r for r in (layout or {}).get("rooms") or [] if isinstance(r, dict) and not r.get("corridor")
            and r.get("name")]


def words(room: dict, cards) -> tuple[str, str]:
    """``(kicker, title)``: the task's project and title from its card, else the room's name alone."""
    card = next((c for c in cards or () if c.get("topic") == room.get("session")), None)
    if card is not None and card.get("title"):
        return str(card.get("project") or ""), str(card["title"])
    return "", str(room.get("name") or "")


def body(image):
    """The title's solid part, letters and rim, as a 1-bit cover: the glow left out."""
    return image.getchannel("A").point(lambda a: 255 if a == 255 else 0)


def strips(mask, scale: int) -> list[tuple[int, int, int, int]]:
    """``mask``'s outline as ``STRIP`` px columns, each its own box, at ``scale``: they follow the slant."""
    out = []
    for x in range(0, mask.width, STRIP):
        box = mask.crop((x, 0, min(mask.width, x + STRIP), mask.height)).getbbox()
        if box:
            out.append(((x + box[0]) * scale, box[1] * scale, (x + box[2]) * scale, box[3] * scale))
    return out


def place(cover, wants) -> dict[str, tuple[int, int]]:
    """Name to top-left of each ``(name, default top-left, body)`` in ``cover``'s px: the nearest spot along and
    under the wall whose body keeps ``GAP`` clear of ``cover`` and of the titles placed before it, else the default."""
    from PIL import Image, ImageChops, ImageFilter

    edge = MARGIN
    taken = Image.new("L", (cover.width + 2 * edge, cover.height + 2 * edge), 0)
    taken.paste(cover.filter(ImageFilter.MaxFilter(2 * GAP + 1)), (edge, edge))
    spots = sorted((abs(k) + j, j, k) for j in range(10) for k in range(-4, 16))
    out = {}
    for name, (x, y), mask in wants:
        out[name] = (x, y)
        for _cost, j, k in spots:
            tx, ty = x + 8 * k + edge, y + 4 * k + 6 * j + edge
            if ImageChops.multiply(taken.crop((tx, ty, tx + mask.width, ty + mask.height)), mask).getbbox() is None:
                out[name] = (tx - edge, ty - edge)
                break
        taken.paste(255, (out[name][0] + edge, out[name][1] + edge), mask.filter(ImageFilter.MaxFilter(2 * GAP + 1)))
    return out


def paint(book, scene, hall, now: float) -> None:
    try:
        _titles(book).paint(book, scene, hall)
    except Exception:
        return


def boxes(book, scene) -> list[tuple[int, int, int, int]]:
    """Canvas boxes of every shown title's outline, a column each, for the nameplates to keep clear of."""
    found = getattr(book, "_room_titles", None)
    return found.boxes(scene) if found is not None else []


def _titles(book) -> "Titles":
    found = getattr(book, "_room_titles", None)
    if found is None:
        found = book._room_titles = Titles()
    return found


def _base_px(painter, u: float, v: float) -> tuple[int, int]:
    """Pixel of tile ``(u, v)`` in the composed map, at 1x."""
    from cli_avatars.app.dungeon_rooms import TILE_HALF_H, TILE_HALF_W

    left, top = painter._base.info.get("origin", (0, 0))
    return round((u - v) * TILE_HALF_W - left), round((u + v) * TILE_HALF_H - top)


class Titles:
    def __init__(self) -> None:
        self._items: dict[str, int] = {}
        self._keys: dict[str, tuple] = {}
        self._photos: dict[tuple, object] = {}
        self._bodies: dict[tuple, object] = {}
        self._seats: tuple = (None, {})

    def paint(self, book, scene, hall) -> None:
        tk = sys.modules.get("tkinter")
        if tk is None or not isinstance(scene, tk.Canvas):
            return
        from cli_avatars.app.door_signs import signs_for

        painter = getattr(scene, "_rooms_painter", None)
        plan = hall.plan()
        shown = {r["name"]: r for r in rooms(painter.layout)} if plan is not None and painter._base else {}
        for name in [n for n in self._items if n not in shown]:
            scene.delete(self._items.pop(name))
            self._keys.pop(name, None)
        if not shown:
            return
        cards = signs_for(book).cards(book.app)
        scale = max(1, int(painter._scale))
        said = {name: words(room, cards) for name, room in shown.items()}
        seats = self._seat(book, scene, painter, plan, said, scale)
        for name, (du, dv, dx, dy) in seats.items():
            at = painter.to_canvas(du, dv)
            if at is None:
                continue
            key = (*said[name], scale)
            x, y = round(at[0]) + dx * scale, round(at[1]) + dy * scale
            item = self._items.get(name)
            if item is None or not scene.find_withtag(item):
                self._items[name] = scene.create_image(x, y, image=self._photo(scene, key), anchor="nw", tags=(TAG,))
            else:
                if self._keys.get(name) != key:
                    scene.itemconfigure(item, image=self._photo(scene, key))
                still.move(scene, item, x, y)
            self._keys[name] = key

    def _seat(self, book, scene, painter, plan, said: dict, scale: int) -> dict:
        """Room name to ``(u, v, dx, dy)``: its front wall's foot and the title's offset from it, at 1x; worked out
        again only when the map, the words or the door signs change."""
        from cli_avatars.app.door_signs import LIFT, anchors, signs_for

        signs = []
        spots = anchors(painter.layout, plan)
        for topic, item in signs_for(book)._items.items():
            box = scene.bbox(item) if topic in spots else None
            if box:
                x, y = _base_px(painter, *spots[topic])
                w, h = (box[2] - box[0]) // scale, (box[3] - box[1]) // scale
                signs.append((x, y - LIFT - h, x + w, y - LIFT))
        key = (id(painter._base), tuple(sorted(said.items())), tuple(signs))
        if self._seats[0] == key:
            return self._seats[1]
        cover = painter._base.getchannel("A")
        for sign in signs:
            cover.paste(255, sign)
        feet, wants = {}, []
        for name in said:
            floor = plan.floor(name)
            if floor is None:
                continue
            feet[name] = (floor.u0, floor.v0 + floor.h)
            x, y = _base_px(painter, *feet[name])
            wants.append((name, (x - PAD, y + DROP - PAD), self._body(said[name])))
        found = place(cover, wants)
        out = {}
        for name, (u, v) in feet.items():
            x, y = _base_px(painter, u, v)
            out[name] = (u, v, found[name][0] - x, found[name][1] - y)
        self._seats = (key, out)
        return out

    def _body(self, said: tuple):
        found = self._bodies.get(said)
        if found is None:
            found = self._bodies[said] = body(title_image(*said))
            if len(self._bodies) > 64:
                self._bodies.pop(next(iter(self._bodies)))
        return found

    def boxes(self, scene) -> list[tuple[int, int, int, int]]:
        out = []
        for name, item in self._items.items():
            key = self._keys.get(name)
            at = scene.coords(item) if key else None
            if at:
                x, y = round(at[0]), round(at[1])
                out += [(x + a, y + b, x + c, y + d) for a, b, c, d in strips(self._body(key[:2]), key[2])]
        return out

    def _photo(self, scene, key: tuple):
        found = self._photos.get(key)
        if found is None:
            from PIL import ImageTk

            found = self._photos[key] = ImageTk.PhotoImage(title_image(*key), master=scene)
            used = set(self._keys.values()) | {key}
            for old in [k for k in self._photos if k not in used]:
                self._photos.pop(old)
        return found
