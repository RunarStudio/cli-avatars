"""MVP.6 art drawn in code at native pixels: the fight poses bent into a roster frame, the clone's glass, and the
small effects (blades over a duel, hit sparks, a slash, the soul leaving, the fallen's bones, the grave bursting open,
the clone's split, the light pouring out of the grave). No Tk."""

from __future__ import annotations

import math

import numpy as np
from PIL import Image

STEPS = 8
FX_STEPS = 6
WHITE = (255, 255, 255)
GLASS = {"claude": (255, 196, 120), "cursor": (120, 228, 255)}


def _ease(k: float) -> float:
    k = min(1.0, max(0.0, k))
    return k * k * (3.0 - 2.0 * k)


def _shift(im: Image.Image, dx: int, dy: int) -> Image.Image:
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (dx, dy), im)
    return out


def _tint(im: Image.Image, rgb, amount: float) -> Image.Image:
    a = np.asarray(im, dtype=np.float32).copy()
    a[..., :3] = a[..., :3] * (1.0 - amount) + np.array(rgb, np.float32) * amount
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")


def _fade(im: Image.Image, keep: float) -> Image.Image:
    a = np.asarray(im).copy()
    a[..., 3] = (a[..., 3].astype(np.float32) * max(0.0, keep)).astype(np.uint8)
    return Image.fromarray(a, "RGBA")


def posed(square: Image.Image, phase: str, step: int, face: int) -> Image.Image:
    """``square`` (one roster frame, native) in a fight phase at ``step`` of ``STEPS``; ``face`` 1 right, -1 left."""
    im = square.convert("RGBA")
    k = step / float(STEPS - 1)
    w, h = im.size
    if phase == "strike":
        lunge = math.sin(math.pi * min(1.0, k / 0.6)) if k < 0.6 else 0.0
        return _shift(im, round(4 * lunge) * face, -round(1 * lunge))
    if phase == "hit":
        out = _shift(im, -round(2 * math.sin(math.pi * k)) * face, 0)
        return _tint(out, WHITE, 0.85) if k < 0.3 else _tint(out, (255, 60, 50), 0.45 * (1 - k)) if k < 0.7 else out
    if phase == "fall":
        if k < 0.2:
            return _tint(_shift(im, -2 * face, 0), (255, 70, 60), 0.6)
        lie = _ease((k - 0.2) / 0.5)
        small = im.resize((round(w * 0.86), round(h * 0.86)), Image.NEAREST)
        body = Image.new("RGBA", im.size, (0, 0, 0, 0))
        body.paste(small, ((w - small.width) // 2, h - small.height), small)
        body = body.rotate(90 * lie * face, resample=Image.NEAREST, center=(w / 2, h - 2))
        body = _tint(body, (150, 150, 170), 0.5 * lie)
        return _fade(body, 1.0 - max(0.0, (k - 0.72) / 0.28))
    if phase == "dead":
        return Image.new("RGBA", im.size, (0, 0, 0, 0))
    if phase == "rise":
        up = _ease(k)
        out = _shift(im, 0, round((1.0 - up) * h * 0.85))
        a = np.asarray(out).copy()
        a[h - 1:, :, 3] = 0
        return _tint(Image.fromarray(a, "RGBA"), (150, 255, 170), 0.6 * (1.0 - up))
    if phase == "cheer":
        hop = math.sin(math.pi * k)
        return _tint(_shift(im, 0, -round(5 * hop)), (255, 220, 90), 0.35 * hop)
    return im


def glass(square: Image.Image, cli: str) -> Image.Image:
    """A clone: the same figure as tinted glass, every other row thinner, a bright rim."""
    im = _tint(square.convert("RGBA"), GLASS.get(cli, WHITE), 0.45)
    a = np.asarray(im).copy()
    alpha = a[..., 3].astype(np.float32)
    alpha[1::2] *= 0.62
    alpha *= 0.86
    solid = a[..., 3] > 40
    rim = solid & ~(np.roll(solid, 1, 0) & np.roll(solid, -1, 0) & np.roll(solid, 1, 1) & np.roll(solid, -1, 1))
    a[rim, :3] = np.array(GLASS.get(cli, WHITE), np.uint8) // 2 + 127
    alpha[rim] = 235
    a[..., 3] = alpha.astype(np.uint8)
    return Image.fromarray(a, "RGBA")


def _canvas(w: int, h: int):
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))


def _px(im, x: int, y: int, rgb, a: int = 255) -> None:
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), (*rgb, a))


def blades(step: int) -> Image.Image:
    """Two crossed swords with gold guards and dark grips, 15x15; ``step`` flashes the crossing."""
    im = _canvas(15, 15)
    steel, edge, gold, grip, ink = (196, 206, 226), (255, 255, 255), (236, 180, 60), (110, 64, 40), (24, 18, 34)
    for i in range(10):
        for x, y in ((1 + i, 1 + i), (13 - i, 1 + i)):
            for ox, oy in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                if not im.getpixel((min(14, max(0, x + ox)), min(14, max(0, y + oy))))[3]:
                    _px(im, x + ox, y + oy, ink, 200)
    for i in range(10):
        _px(im, 1 + i, 1 + i, steel)
        _px(im, 13 - i, 1 + i, steel)
        _px(im, 2 + i, 1 + i, edge, 170)
    for x, y in ((9, 12), (10, 11), (11, 10), (12, 9), (5, 12), (4, 11), (3, 10), (2, 9)):
        _px(im, x, y, gold)
    for x, y in ((12, 12), (13, 13), (2, 12), (1, 13)):
        _px(im, x, y, grip)
    if step % 2 == 0:
        for x, y in ((7, 5), (6, 6), (8, 6), (7, 7), (7, 6), (7, 4), (5, 6), (9, 6)):
            _px(im, x, y, (255, 250, 200))
    return im


def spark(step: int) -> Image.Image:
    """A hit: a white core and eight rays thrown out, cooling from yellow to red, 21x21."""
    im = _canvas(21, 21)
    k = step / float(FX_STEPS - 1)
    reach = 2 + round(8 * k)
    hot = [(255, 255, 255), (255, 240, 140), (255, 190, 70), (240, 110, 50), (200, 60, 40), (140, 40, 40)][step]
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
        diag = dx and dy
        for r in range(max(1, reach - 3), reach + 1 - diag):
            _px(im, 10 + dx * r, 10 + dy * r, hot, round(255 * (1 - 0.6 * k)))
    if step < 3:
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (2, 0), (-2, 0), (0, 2), (0, -2)):
            _px(im, 10 + dx, 10 + dy, WHITE)
    return im


def slash(step: int, face: int) -> Image.Image:
    """The swing: a white crescent with a cyan trail sweeping down past the struck side, 18x18."""
    im = _canvas(18, 18)
    k = step / float(FX_STEPS - 1)
    for i in range(18):
        t = i / 17.0
        if t > 0.35 + k:
            break
        ang = math.radians(-75 + 150 * t)
        fade = round(255 * (1 - 0.8 * k) * (0.35 + 0.65 * t))
        for r, rgb, a in ((8, (120, 200, 255), fade // 2), (9, (255, 255, 255), fade), (10, (210, 240, 255), fade)):
            _px(im, 4 + round(r * math.cos(ang)), 9 + round(r * math.sin(ang)), rgb, a)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if face < 0 else im


def wisp(step: int) -> Image.Image:
    """The soul leaving: a small pale ghost, rising and thinning over ``STEPS``, 12x26."""
    im = _canvas(12, 26)
    k = step / float(STEPS - 1)
    top = round(14 - 12 * k)
    a = round(230 * (1 - k))
    shape = ("..####..", ".######.", "##.##.##", "########", "########", "#.#..#.#")
    for y, row in enumerate(shape):
        for x, c in enumerate(row):
            if c == "#":
                _px(im, 2 + x, top + y, (220, 236, 255), a)
    for i in range(3):
        _px(im, 5 + (i + step) % 3 - 1, top + 7 + i, (170, 200, 255), a // 2)
    return im


def bones(step: int) -> Image.Image:
    """Where one fell: a skull over two crossed bones, 13x9, fading out at the last steps."""
    im = _canvas(13, 9)
    a = 255 if step < STEPS - 2 else 120
    bone, dark = (232, 226, 206), (60, 50, 60)
    for x, y in ((0, 8), (1, 7), (2, 6), (10, 6), (11, 7), (12, 8), (0, 6), (12, 6), (1, 8), (11, 8)):
        _px(im, x, y, bone, a)
    for x in range(3, 10):
        _px(im, x, 7, bone, a)
    for y in range(0, 6):
        for x in range(4, 9):
            _px(im, x, y, bone, a)
    for x, y in ((5, 2), (7, 2), (6, 4), (5, 5), (7, 5)):
        _px(im, x, y, dark, a)
    return im


def burst(step: int, rgb=(140, 255, 170)) -> Image.Image:
    """The grave opening (or a clone splitting): a ring of light and clods thrown up, 24x16."""
    im = _canvas(24, 16)
    k = step / float(FX_STEPS - 1)
    r = 3 + 8 * k
    a = round(255 * (1 - k))
    for i in range(24):
        ang = 2 * math.pi * i / 24
        _px(im, 12 + round(r * math.cos(ang)), 12 + round(r * 0.45 * math.sin(ang)), rgb, a)
    for i, (dx, up) in enumerate(((-6, 9), (5, 11), (-2, 12), (8, 7), (-9, 6))):
        y = 12 - round(up * math.sin(math.pi * min(1.0, k * 1.2)))
        _px(im, 12 + round(dx * k), y, (92, 70, 52) if i % 2 else rgb, a)
    for y in range(max(0, 12 - round(10 * (1 - k))), 13):
        _px(im, 12, y, (230, 255, 230), round(a * 0.7))
    return im


def beam(step: int) -> Image.Image:
    """The grave giving one back: a pale green light pouring up out of the ground, motes rising in it, 28x48."""
    im = _canvas(28, 48)
    k = step / float(STEPS - 1)
    glow = math.sin(math.pi * min(1.0, k * 1.15))
    for y in range(48):
        up = (47 - y) / 47.0
        half = 3.0 + 6.0 * up * (0.6 + 0.4 * glow)
        a = glow * (1.0 - up) ** 0.7 * 200
        for x in range(28):
            d = abs(x - 13.5) / half
            if d < 1.0:
                core = 1.0 - d
                rgb = (200 + round(55 * core), 255, 210 + round(45 * core))
                _px(im, x, y, rgb, round(a * (0.35 + 0.65 * core)))
    for i in range(7):
        y = 44 - round((k * 1.3 + i * 0.37) % 1.0 * 40)
        _px(im, 9 + (i * 5) % 11, y, (240, 255, 240), round(230 * glow))
    return im
