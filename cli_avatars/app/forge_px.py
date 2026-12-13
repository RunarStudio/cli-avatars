"""FORJA pieces drawn in code on the kit's 16x8 grid at 1x: the forge, anvil, bellows, tools and the two smiths. No Tk.

Original designs in the kit's palette (night stone, iron, warm wood) with lava and firelight. ``smith`` is one frame
of a dwarf's hammer loop, facing right, in a ``SMITH`` canvas whose ``STRIKE`` pixel is where the hammer lands.
"""

from __future__ import annotations

import math
from functools import lru_cache

from PIL import Image, ImageDraw

from cli_avatars.app.park_px import (
    EMBER,
    GLOW,
    IRON,
    IRON_D,
    IRON_L,
    STONE,
    STONE_D,
    STONE_H,
    STONE_L,
    WATER,
    WATER_L,
    WOOD,
    WOOD_D,
    WOOD_L,
    Pad,
    Sprite,
    _outline,
    mix,
)

LAVA_D, LAVA, LAVA_L, LAVA_H = (150, 34, 22), (255, 106, 42), (255, 168, 60), (255, 230, 140)
SPARK = (255, 250, 235)
CORE = (255, 232, 170)
SOOT, COAL = (20, 15, 24), (30, 24, 34)
LEATHER, LEATHER_D = (126, 66, 40), (78, 38, 26)
WARM = mix(STONE_L, LAVA, 0.35)
STEPS = 16
SMITH = (40, 30)
FEET = (12, 26)
STRIKE = (29, 19)
# phase of the loop (0 is the hit) -> the hammer arm's angle in degrees, 0 pointing ahead, negative up
SWING = (8, -10, -4, -4, -12, -25, -38, -52, -66, -80, -94, -106, -118, -120, -62, -22)

_BODY = (
    "...HHHH....",
    "..HhHHHH...",
    ".HHHHHHHH..",
    "..SSSSeS...",
    ".BBbBBBBS..",
    ".BBBbBBB...",
    "TTBBBBBTT..",
    "TtABBBATT..",
    "TtAAaAATT..",
    ".TAAaAAT...",
    ".KKAAAKK...",
    "..LL.LL....",
    ".KKK.KKK...",
)
# who -> helmet, its shine, beard, its shade, tunic
_LOOKS = (((112, 108, 132), (196, 192, 214), (222, 116, 42), (168, 74, 28), (62, 80, 112)),
          ((122, 82, 46), (176, 128, 74), (206, 202, 194), (148, 144, 150), (96, 58, 66)),
          ((150, 118, 52), (228, 196, 104), (58, 44, 44), (34, 26, 30), (70, 104, 82)),
          ((92, 54, 46), (150, 96, 76), (232, 190, 96), (176, 132, 56), (88, 70, 122)),
          ((74, 98, 104), (150, 186, 190), (146, 86, 52), (98, 54, 34), (128, 84, 44)),
          ((132, 62, 50), (208, 116, 92), (236, 232, 222), (170, 166, 172), (52, 92, 104)),
          ((84, 82, 96), (150, 148, 170), (196, 70, 44), (132, 40, 28), (110, 96, 54)),
          ((104, 84, 124), (176, 152, 204), (116, 108, 104), (72, 66, 68), (124, 54, 50)))
ORE = (104, 96, 122)
SPLASH, SPLASH_L = (120, 170, 230), (214, 232, 255)
BRASS, BRASS_L, BRASS_D = (204, 150, 58), (250, 214, 120), (126, 84, 36)


@lru_cache(maxsize=None)
def forge() -> Sprite:
    """The central forge: a stone hearth with a bed of coals and a square stack behind it, its mouth glowing."""
    p = Pad(72, 86, 36, 66)
    p.shadow(32, 11)
    p.box(-1.0, -0.8, 1.0, 0.8, 0, 11, WARM, STONE, STONE_D)
    for z in (4, 8):
        p.line([p.iso(-1.0, 0.8, z), p.iso(1.0, 0.8, z)], STONE_D)
        p.line([p.iso(1.0, 0.8, z), p.iso(1.0, -0.8, z)], SOOT)
    for k in (-0.5, 0.1, 0.6):
        p.line([p.iso(k, 0.8, 4), p.iso(k, 0.8, 8)], STONE_D)
    p.line([p.iso(-1.0, 0.8, 11), p.iso(1.0, 0.8, 11)], IRON_L)
    p.line([p.iso(1.0, 0.8, 11), p.iso(1.0, -0.8, 11)], IRON)
    p.box(-1.0, -0.8, -0.2, 0.0, 11, 30, STONE, mix(STONE, LAVA, 0.3), STONE_D)
    p.box(-0.92, -0.72, -0.28, -0.08, 30, 46, STONE, mix(STONE, LAVA, 0.16), STONE_D)
    p.box(-1.0, -0.8, -0.2, 0.0, 46, 49, STONE_L, STONE, mix(STONE_D, STONE, 0.5))
    p.ellipse(*p.iso(-0.6, -0.4, 49), 5, 2.5, SOOT)
    for z in (17, 23, 35, 41):
        k = 0.08 * (z > 30)
        p.line([p.iso(-1.0 + k, -k, z), p.iso(-0.2 - k, -k, z)], STONE_D)
    p.line([p.iso(-1.0, 0.0, 30), p.iso(-0.2, 0.0, 30)], IRON_L)
    p.line([p.iso(-0.2, 0.0, 30), p.iso(-0.2, -0.8, 30)], IRON)
    p.poly([p.iso(-0.85, 0.0, 12), p.iso(-0.35, 0.0, 12), p.iso(-0.35, 0.0, 24), p.iso(-0.6, 0.0, 29),
            p.iso(-0.85, 0.0, 24)], SOOT)
    p.poly([p.iso(-0.78, 0.0, 12), p.iso(-0.42, 0.0, 12), p.iso(-0.42, 0.0, 20), p.iso(-0.6, 0.0, 23),
            p.iso(-0.78, 0.0, 20)], LAVA)
    p.poly([p.iso(-0.7, 0.0, 12), p.iso(-0.5, 0.0, 12), p.iso(-0.5, 0.0, 16), p.iso(-0.7, 0.0, 16)], LAVA_L)
    cx, cy = p.iso(0.3, 0.15, 11)
    p.ellipse(cx, cy, 17, 8, SOOT)
    p.ellipse(cx, cy, 14, 6, LAVA_D)
    p.ellipse(cx, cy, 11, 4.5, LAVA)
    p.ellipse(cx - 1, cy, 6, 2.5, LAVA_L)
    for dx, dy in ((-9, 1), (-4, -3), (6, 2), (10, -1), (1, 3), (-12, -1)):
        p.dot(cx + dx, cy + dy, COAL)
    return p.done()


@lru_cache(maxsize=None)
def anvil() -> Sprite:
    """An iron anvil on an oak stump, a bar glowing on its face."""
    p = Pad(34, 26, 17, 19)
    p.shadow(12, 4)
    p.box(-0.32, -0.32, 0.32, 0.32, 0, 4, WOOD_L, WOOD, WOOD_D)
    p.box(-0.18, -0.14, 0.18, 0.14, 4, 6, IRON, IRON, IRON_D)
    p.box(-0.4, -0.17, 0.3, 0.17, 6, 9, IRON_L, IRON, IRON_D)
    tip = p.iso(0.62, 0.0, 8)
    p.poly([p.iso(0.3, 0.17, 9), p.iso(0.3, -0.17, 9), tip], IRON_L)
    p.poly([p.iso(0.3, 0.17, 9), tip, p.iso(0.3, 0.17, 7)], IRON)
    a, b = p.iso(-0.25, 0.0, 9), p.iso(0.15, 0.0, 9)
    p.line([a, b], LAVA_L, 2)
    p.line([(a[0] + 2, a[1]), (b[0] - 2, b[1])], LAVA_H)
    return p.done()


@lru_cache(maxsize=None)
def bellows(squeeze: int = 0) -> Sprite:
    """Leather bellows on an iron stand, nozzle to the forge; ``squeeze`` 0 (full) to 2 (pressed)."""
    p = Pad(42, 32, 14, 26)
    p.shadow(15, 4, 8)
    lift = (11, 7, 3)[squeeze]
    for x in (14, 30):
        p.line([(x, 20), (x, 26)], IRON_D, 2)
    p.line([(1, 17), (9, 16)], IRON_L, 2)
    p.poly([(9, 15), (34, 18), (34, 19 - lift), (9, 13)], LEATHER)
    for x in range(13, 34, 4):
        k = (x - 9) / 25.0
        p.line([(x, 15 + k * 3), (x, 14 - k * (lift - 5))], LEATHER_D)
    p.line([(8, 17), (35, 20)], WOOD_D, 2)
    p.line([(8, 13), (35, 18 - lift)], WOOD_L, 2)
    p.line([(35, 18 - lift), (40, 16 - lift)], WOOD, 2)
    for x in (12, 22, 32):
        p.dot(x, 13 - (x - 8) / 27.0 * (lift - 5) - 1, GLOW)
    return p.done()


@lru_cache(maxsize=None)
def trough() -> Sprite:
    """A quench tub: a half barrel of dark water with a blade cooling in it."""
    p = Pad(24, 30, 12, 24)
    p.shadow(11, 4)
    p.ellipse(12, 23, 9, 4, WOOD_D)
    p.rect(3, 13, 21, 23, WOOD)
    p.rect(3, 13, 5, 23, WOOD_L)
    p.rect(18, 13, 21, 23, WOOD_D)
    for y in (15, 21):
        p.line([(3, y), (21, y)], IRON)
    p.ellipse(12, 13, 9, 4.5, WOOD_L)
    p.ellipse(12, 13, 7, 3.2, WATER)
    p.line([(8, 12), (11, 12)], WATER_L)
    p.line([(14, 13), (19, 2)], IRON_L, 2)
    p.line([(18, 4), (21, 5)], WOOD_D, 2)
    return p.done()


@lru_cache(maxsize=None)
def coal() -> Sprite:
    """A heap of coal with a shovel stuck in it."""
    p = Pad(32, 24, 16, 18)
    p.shadow(13, 4)
    for cx, cy, rx, ry in ((16, 15, 12, 5), (13, 12, 8, 4), (19, 11, 7, 4), (16, 8, 5, 3)):
        p.ellipse(cx, cy, rx, ry, COAL)
        p.ellipse(cx - 2, cy - 1, rx * 0.4, ry * 0.4, (52, 44, 62))
    for x, y in ((9, 15), (20, 14), (15, 10), (23, 12)):
        p.dot(x, y, EMBER)
    p.line([(22, 12), (29, 1)], WOOD_L, 2)
    p.poly([(19, 12), (24, 10), (25, 15), (21, 16)], IRON_L)
    return p.done()


@lru_cache(maxsize=None)
def ingots() -> Sprite:
    """Three iron bars stacked, the top one still hot."""
    p = Pad(30, 20, 15, 13)
    p.shadow(11, 3)
    p.box(-0.5, -0.2, 0.05, 0.2, 0, 3, IRON_L, IRON, IRON_D)
    p.box(0.1, -0.2, 0.65, 0.2, 0, 3, IRON_L, IRON, IRON_D)
    p.box(-0.2, -0.2, 0.35, 0.2, 3, 6, LAVA_L, LAVA, LAVA_D)
    return p.done()


@lru_cache(maxsize=None)
def rack() -> Sprite:
    """Smith hammers and a pair of tongs hung from a rail on the left wall."""
    p = Pad(48, 42, 24, 40)
    rail = 25

    def at(v: float, drop: float = 0.0) -> tuple[float, float]:
        x, y = p.iso(0.0, v, rail)
        return x, y + drop

    p.line([at(-1.3), at(1.3)], WOOD, 2)
    for v in (-1.3, 1.3):
        p.dot(*at(v), IRON_L)
    for v, (w, h), long in ((-0.95, (7, 4), 13), (-0.35, (5, 3), 11), (0.2, (6, 3), 12)):
        x, y = at(v, 2)
        p.line([(x, y + h), (x, y + long)], WOOD_L, 2)
        p.rect(round(x - w / 2), round(y), round(x + w / 2), round(y + h), IRON)
        p.rect(round(x - w / 2), round(y), round(x + w / 2), round(y), IRON_L)
    x, y = at(0.85, 2)
    p.line([(x - 2, y), (x + 1, y + 13)], IRON_L)
    p.line([(x + 2, y), (x - 1, y + 13)], IRON)
    p.dot(x, y + 5, IRON_L)
    return p.done()


@lru_cache(maxsize=None)
def spout() -> Sprite:
    """A stone gutter in the left wall; lava runs from its lip into the channel."""
    p = Pad(22, 36, 11, 30)
    p.box(-0.1, -0.3, 0.3, 0.3, 17, 24, STONE_H, STONE_L, STONE_D)
    p.rect(11, 8, 13, 11, SOOT)
    p.rect(11, 10, 13, 30, LAVA)
    p.rect(11, 10, 11, 30, LAVA_L)
    return p.done()


@lru_cache(maxsize=None)
def grind(spin: int = 0) -> Sprite:
    """A grindstone on an oak frame over a drip tray; ``spin`` turns the mark on the wheel."""
    p = Pad(26, 26, 13, 21)
    p.shadow(10, 4)
    p.box(-0.35, -0.22, 0.35, 0.22, 0, 2, WATER, WOOD, WOOD_D)
    for x in (5, 20):
        p.line([(x, 20), (x + (3 if x < 13 else -3), 9)], WOOD_L, 2)
    p.ellipse(13, 10, 6.5, 7, STONE_D)
    p.ellipse(13, 10, 5.5, 6, STONE_L)
    p.ellipse(12, 9, 3, 3.4, STONE_H)
    p.dot(13, 10, IRON_D)
    for k in range(3):
        angle = math.tau * (k / 3.0 + spin / 12.0)
        p.dot(13 + 4 * math.cos(angle), 10 + 4.5 * math.sin(angle), STONE_D)
    p.line([(18, 10), (23, 10), (23, 13)], IRON_L)
    return p.done()


@lru_cache(maxsize=None)
def cart(full: bool = True, roll: int = 0) -> Sprite:
    """An iron-bound ore cart on two wheels, heaped with ore when ``full``."""
    p = Pad(34, 28, 17, 21)
    p.shadow(13, 4)
    p.box(-0.45, -0.28, 0.45, 0.28, 3, 11, WOOD_D, WOOD, WOOD_D)
    p.line([p.iso(-0.45, 0.28, 11), p.iso(0.45, 0.28, 11)], IRON_L)
    p.line([p.iso(0.45, 0.28, 11), p.iso(0.45, -0.28, 11)], IRON)
    p.line([p.iso(-0.45, 0.28, 6), p.iso(0.45, 0.28, 6)], IRON)
    if full:
        cx, cy = p.iso(0.0, 0.0, 12)
        p.ellipse(cx, cy, 8, 4, ORE)
        p.ellipse(cx - 1, cy - 2, 5, 3, mix(ORE, STONE_H, 0.5))
        for dx, dy, tone in ((-4, 0, LAVA_L), (2, -2, BRASS_L), (4, 1, LAVA_L), (-1, -3, SPARK)):
            p.dot(cx + dx, cy + dy, tone)
    for u in (-0.3, 0.3):
        x, y = p.iso(u, 0.3, 3)
        p.ellipse(x, y, 3, 3, IRON_D)
        p.dot(x + (1, 0, -1, 0)[(roll + (u > 0)) % 4], y + (0, 1, 0, -1)[(roll + (u > 0)) % 4], IRON_L)
    return p.done()


@lru_cache(maxsize=None)
def bell(swing: int = 0) -> Sprite:
    """The alarm bell on an iron bracket on the back wall; ``swing`` -1, 0 or 1."""
    p = Pad(18, 22, 9, 20)
    p.line([(2, 3), (9, 3), (9, 6)], IRON_L)
    p.line([(2, 3), (2, 8)], IRON_D)
    x = 9 + 2 * swing
    p.poly([(x - 2, 7), (x + 2, 7), (x + 4, 14), (x - 4, 14)], BRASS)
    p.line([(x - 2, 8), (x - 3, 13)], BRASS_L)
    p.line([(x - 4, 14), (x + 4, 14)], BRASS_D)
    p.dot(x - swing, 16, BRASS_L)
    p.line([(x - swing, 17), (x - 2 * swing, 20)], WOOD_D)
    return p.done()


def _look(who: int) -> dict:
    helm, shine, beard, shade, tunic = _LOOKS[who % len(_LOOKS)]
    return {"H": helm, "h": shine, "S": (224, 164, 122), "e": SOOT, "B": beard, "b": shade, "T": tunic,
            "t": mix(tunic, (255, 255, 255), 0.25), "A": LEATHER, "a": LEATHER_D, "K": (40, 28, 30),
            "L": (58, 46, 62)}


@lru_cache(maxsize=4 * STEPS)
def smith(who: int, phase: int) -> Image.Image:
    """A dwarf smith at ``phase`` of the loop: the arm lifts slowly, holds, comes down; 0 is the hit."""
    image = Image.new("RGBA", SMITH, (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    lean = 1 if phase == 0 else -1 if phase in (12, 13) else 0
    squash = 1 if phase == 0 else 0
    draw.ellipse((FEET[0] - 7, FEET[1] - 2, FEET[0] + 7, FEET[1] + 2), fill=(7, 4, 11, 115))
    look = _look(who)
    left, top = FEET[0] - 5, FEET[1] - len(_BODY) + 1
    for row, line in enumerate(_BODY):
        shift = lean if row < 6 else 0
        y = top + row + (squash if row < 10 else 0)
        for col, ch in enumerate(line):
            if ch != ".":
                image.putpixel((left + col + shift, y), (*look[ch], 255))
    angle = math.radians(SWING[phase % STEPS])
    sx, sy = FEET[0] + 3 + lean, FEET[1] - 7 + squash
    reach = (STRIKE[0] - sx - 2) if phase == 0 else 10.0
    hx, hy = sx + 4 * math.cos(angle), sy + 4 * math.sin(angle)
    ex, ey = sx + reach * math.cos(angle), sy + reach * math.sin(angle)
    draw.line((sx, sy, hx, hy), fill=(*look["T"], 255), width=2)
    draw.line((hx, hy, ex, ey), fill=(*WOOD_L, 255))
    nx, ny = -math.sin(angle), math.cos(angle)
    size = 2.0 + who % 2
    head = [(ex - nx * size, ey - ny * size), (ex + nx * size, ey + ny * size),
            (ex + nx * size + 3 * math.cos(angle), ey + ny * size + 3 * math.sin(angle)),
            (ex - nx * size + 3 * math.cos(angle), ey - ny * size + 3 * math.sin(angle))]
    draw.polygon([(round(x), round(y)) for x, y in head], fill=(*IRON_L, 255))
    draw.line([(round(head[1][0]), round(head[1][1])), (round(head[2][0]), round(head[2][1]))], fill=(*IRON, 255))
    image.putpixel((round(hx), round(hy)), (224, 164, 122, 255))
    _outline(image)
    return image
