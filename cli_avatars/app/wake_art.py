"""WAKE-BUTTONS: the Claude · Wake button drawn in code at 1x: copper stone frame, golden runes, amber sun. No Tk.

The cell, frame, plate and light engine are shared through a ``Skin``; ``wake_cursor`` and ``wake_grok`` draw the
other two buttons with it.

``frame(state, i)`` is one ``W`` x ``H`` RGBA image: the 56 px cell and its «III» plate. States: ``idle`` (a
breathing loop), ``hover``, ``pressed`` and ``handover`` (New chat · Handover: golden orb, four-point star, two orbs
splitting). Light is a field quantized to short ramps with an ordered dither, so halos stay crisp pixels.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from functools import lru_cache
from typing import Callable

import numpy as np
from PIL import Image

CELL, PLATE = 56, 11
W, H = CELL, CELL + PLATE
C = (CELL - 1) / 2
FRAMES = {"idle": 8, "hover": 1, "pressed": 1, "handover": 12}

INK = (12, 8, 18)
LIP = (8, 5, 10)
WELL = [(11, 6, 15), (28, 11, 20), (54, 19, 22), (90, 32, 24), (136, 54, 26), (184, 86, 30), (228, 132, 44)]
STONE = [(40, 17, 20), (82, 36, 30), (130, 62, 40), (176, 94, 52), (216, 134, 72), (246, 186, 112)]
GOLD = [(110, 62, 20), (170, 106, 24), (217, 155, 33), (255, 208, 115), (255, 244, 223)]
SUN = [(112, 34, 16), (180, 70, 24), (230, 116, 30), (252, 162, 46), (255, 204, 94), (255, 236, 168), (255, 252, 238)]
EDGE = (84, 30, 14)
HOVER_RIM = (150, 86, 30)
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16 - 0.5

RUNES = [
    ("X..", "XX.", "X.X", "X.."),
    (".X.", "X.X", ".X.", ".X."),
    ("X.X", ".X.", ".X.", "X.X"),
    ("XXX", "X..", "XX.", "X.."),
    (".X.", ".XX", ".X.", "XX."),
    ("X.X", "XXX", ".X.", ".X."),
    ("XX.", "X.X", "XX.", "X.."),
    (".XX", "X..", ".X.", "..X"),
]
SPOTS = (13, 22, 33, 42)
SEAMS = {"T": (18, 28, 38), "R": (17, 27, 37), "B": (8, 26, 38), "L": (19, 29, 47)}

YY, XX = np.mgrid[0:H, 0:W]
DX, DY = np.minimum(XX, CELL - 1 - XX), np.minimum(YY, CELL - 1 - YY)
E = np.where(YY < CELL, np.minimum(np.minimum(DX, DY), DX + DY - 3), -1)
SIDE = np.select([DY <= DX, True], [np.where(YY < C, 0, 2), np.where(XX < C, 3, 1)])
DITHER = BAYER[YY % 4, XX % 4]


def _hash(n: np.ndarray) -> np.ndarray:
    n = (n.astype(np.int64) * 2654435761 + 40503) & 0xFFFFFFFF
    return ((n ^ (n >> 15)) % 1000) / 1000.0


NOISE = _hash(YY * W + XX) - 0.5


def _q(v: np.ndarray, ramp, dither: float = 1.0) -> np.ndarray:
    """Ramp colours for values in 0..1, ordered-dithered between tones."""
    idx = np.clip(np.floor(v * (len(ramp) - 1) + 0.5 + DITHER * dither), 0, len(ramp) - 1).astype(int)
    return np.array(ramp, np.uint8)[idx]


def _grow(m: np.ndarray) -> np.ndarray:
    g = m.copy()
    g[1:] |= m[:-1]
    g[:-1] |= m[1:]
    g[:, 1:] |= m[:, :-1]
    g[:, :-1] |= m[:, 1:]
    return g


def _rune_cells(glyphs=RUNES) -> list[tuple[int, int, int]]:
    """Every carved rune pixel as (rune index, x, y); the 16 runes run clockwise from the top left."""
    out = []
    order = [("T", s) for s in SPOTS] + [("R", s) for s in SPOTS] + [("B", s) for s in SPOTS[::-1]]
    order += [("L", s) for s in SPOTS[::-1]]
    for k, (side, s) in enumerate(order):
        rows = glyphs[k % len(glyphs)]
        for gy, row in enumerate(rows):
            for gx, ch in enumerate(row):
                if ch != "X":
                    continue
                if side == "T":
                    x, y = s - 1 + gx, 2 + gy
                elif side == "B":
                    x, y = s + 1 - gx, CELL - 3 - gy
                elif side == "L":
                    x, y = 2 + gy, s + 1 - gx
                else:
                    x, y = CELL - 3 - gy, s - 1 + gx
                out.append((k, x, y))
    return out


RUNE_PX = _rune_cells()


def _stone(light: float, press: bool) -> np.ndarray:
    """Band values: bevels lit from the top left, chiselled blocks, pits and flecks; ``press`` flips the outer bevel."""
    v = 0.5 + light + NOISE * 0.08
    tl = (SIDE == 0) | (SIDE == 3)
    v = np.where(E == 1, v + np.where(tl, 0.32, -0.24) * (-1 if press else 1), v)
    v = np.where(E == 2, v + np.where(tl, 0.08, -0.06), v)
    v = np.where(E == 6, v + np.where(tl, -0.34, 0.22), v)
    face = (E >= 2) & (E <= 5)
    along = np.where((SIDE == 0) | (SIDE == 2), XX, YY)
    block = np.zeros((H, W))
    for side, cuts in SEAMS.items():
        on = SIDE == "TRBL".index(side)
        for c in cuts:
            v = np.where(on & face & (along == c), 0.04, v)
            v = np.where(on & face & (along == c + 1), v + 0.16, v)
            v = np.where(on & face & (along == c - 1), v - 0.1, v)
        block = np.where(on, _hash(SIDE * 97 + np.searchsorted(np.array(cuts), along)) - 0.5, block)
    grain = _hash(YY * 131 + XX * 7 + 3)
    v = np.where(face & (grain < 0.035), v - 0.24, v)
    v = np.where(face & (grain > 0.985), v + 0.2, v)
    return v + block * 0.14


def _diamond(sx: int, sy: int, light: float):
    """A corner stud: a gold diamond lit from the top left."""
    stud = (np.abs(XX - sx) + np.abs(YY - sy)) <= 2
    return stud, 0.55 + 0.25 * np.sign((sx - XX) + (sy - YY)) + light


@dataclass(frozen=True)
class Skin:
    """One button's materials: band and plate ramp, lit marks ramp, well ramp, object edge, marks and studs."""

    band: list
    glyph: list
    well: list
    edge: tuple
    marks: list
    texture: Callable
    stud: Callable


CLAUDE = Skin(STONE, GOLD, WELL, EDGE, RUNE_PX, _stone, _diamond)


def _glow(sources, rings=(), beams: float = 0.0, beam_phase: float = 0.0) -> np.ndarray:
    """Light in the well: soft sources ``(x, y, amount, spread)``, expanding rings and the sun's faint beams."""
    g = np.zeros((H, W))
    for x, y, amt, sig in sources:
        d2 = ((XX - x) ** 2 + (YY - y) ** 2) / (sig * sig)
        g += amt * (0.65 * np.exp(-d2 / 2) + 0.35 / (1 + d2))
    for x, y, rho, amt in rings:
        d = np.hypot(XX - x, YY - y)
        g += amt * np.exp(-(((d - rho) / 1.3) ** 2))
    if beams and sources:
        x, y = sources[0][:2]
        d, th = np.hypot(XX - x, YY - y), np.arctan2(YY - y, XX - x)
        long = np.maximum(np.cos(4 * th), 0) ** 6 * (0.6 + 0.4 * math.cos(beam_phase))
        short = np.maximum(np.cos(4 * th + math.pi), 0) ** 6 * (0.6 - 0.4 * math.cos(beam_phase))
        g += beams * (long + 0.6 * short) * np.exp(-d / 22) * (d > 8)
    return g


def _sun(cx: float, cy: float, rays: float, short: float, core: float):
    """The sun's mask and values: a ringed disc, eight long tapered rays and eight short ones between them."""
    dx, dy = XX - cx, YY - cy
    d = np.hypot(dx, dy)
    disc = d <= 6.5
    m, v = disc.copy(), np.zeros((H, W))
    lit = np.clip((-dx * 0.55 - dy * 0.65) / 6.5, -1, 1)
    nz = np.sqrt(np.clip(1 - (d / 6.6) ** 2, 0, 1))
    v = np.where(disc, 0.4 + nz * 0.36 + lit * 0.2 + core, v)
    v = np.where(disc & (np.abs(d - 4.4) < 0.45), v - 0.3, v)
    v = np.where(disc & (d > 5.7), 0.3 + lit * 0.14, v)
    for k in range(16):
        a = k * math.pi / 8
        reach = rays if k % 2 == 0 else short
        if reach <= 7:
            continue
        along = dx * math.cos(a) + dy * math.sin(a)
        across = -dx * math.sin(a) + dy * math.cos(a)
        t = (along - 6.0) / (reach - 6.0)
        half = (2.3 if k % 2 == 0 else 1.25) * (1 - t) + 0.35
        ray = (t >= 0) & (t <= 1) & (np.abs(across) <= half) & ~disc
        side = np.sign(across) * (1 if math.sin(a - math.pi / 4) > 0 else -1)
        val = 0.3 + (1 - t) * 0.4 + side * 0.13 + (0.06 if k % 2 == 0 else -0.06)
        v = np.where(ray & ~m, val, v)
        m |= ray
    return m, v


def _orbs(centres, r: float):
    """Metaball orbs: one centre is a sphere, two pull a neck and then split (mitosis)."""
    f = np.zeros((H, W))
    for x, y in centres:
        f += r * r / np.maximum((XX - x) ** 2 + (YY - y) ** 2, 0.25)
    m = f >= 1.0
    near = np.argmin([np.hypot(XX - x, YY - y) for x, y in centres], axis=0)
    cx = np.choose(near, [c[0] for c in centres])
    cy = np.choose(near, [c[1] for c in centres])
    dx, dy = (XX - cx) / r, (YY - cy) / r
    lit = np.clip(-dx * 0.6 - dy * 0.7, -1, 1)
    depth = np.clip(1 - 1 / np.maximum(f, 1e-6), 0, 1)
    v = 0.18 + np.sqrt(depth) * 0.42 + lit * 0.34
    rim = _grow(~m) & m
    v = np.where(rim, np.minimum(v, 0.32) + np.where(lit > 0.2, 0.15, 0), v)
    sx, sy = np.round(cx - r * 0.38), np.round(cy - r * 0.42)
    spec = ((XX == sx) & (YY == sy)) | (r > 5.5) & ((XX == sx + 1) & (YY == sy) | (XX == sx) & (YY == sy + 1))
    return m, np.where(spec & m, 1.0, v)


def _star(cx: float, cy: float, a: float, b: float = 0.0, flare: bool = True):
    """A four-point star (concave astroid), with a smaller diagonal one when ``b`` is set."""
    dx, dy = np.abs(XX - cx) + 0.01, np.abs(YY - cy) + 0.01
    m = (dx / a) ** 0.56 + (dy / a) ** 0.56 <= 1
    lines = ((dx < 0.6) & (dy < a + 4)) | ((dy < 0.6) & (dx < a + 4))
    v = np.where(m, 1.05 - np.hypot(dx, dy) / a * 0.75, 0.75 - np.maximum(dx, dy) / (a + 4) * 0.5)
    if flare:
        m |= lines
    if b:
        u, w = np.abs(dx - dy) / math.sqrt(2) + 0.01, (dx + dy) / math.sqrt(2) + 0.01
        d2 = (np.sqrt(u / b) + np.sqrt(w / b) <= 1) & ~m
        v = np.where(d2, 0.75 - np.hypot(dx, dy) / b * 0.4, v)
        m |= d2
    return m, v


def _paint(img: np.ndarray, a: np.ndarray, mask: np.ndarray, v: np.ndarray, ramp, dither: float = 1.0) -> None:
    cols = _q(np.clip(v, 0, 1), ramp, dither)
    img[mask] = cols[mask]
    a |= mask


def _plate(img: np.ndarray, a: np.ndarray, light: float, lit: float, skin: Skin) -> None:
    """The «III» plate under the cell: a tab of the frame's material, a bracket and the numeral in the marks' colour."""
    tab = (XX >= 18) & (XX <= 37) & (YY >= 58) & (YY <= 65) & ~(((XX == 18) | (XX == 37)) & ((YY == 58) | (YY == 65)))
    v = 0.5 + light + NOISE * 0.12 + np.where(YY == 58, 0.25, 0) + np.where(YY == 65, -0.25, 0)
    _paint(img, a, tab, v, skin.band)
    bracket = (XX >= 26) & (XX <= 29) & (YY == 56)
    _paint(img, a, bracket, np.where(XX == 26, 0.3, 0.15) + np.zeros((H, W)), skin.band, 0)
    bar = (XX >= 22) & (XX <= 33) & ((YY == 59) | (YY == 64))
    stems = np.isin(XX, (23, 24, 27, 28, 31, 32)) & (YY >= 60) & (YY <= 63)
    num = bar | stems
    nv = 0.45 + lit * 0.4 + np.where(YY == 59, 0.2, 0) + np.where(np.isin(XX, (23, 27, 31)), 0.12, -0.05)
    _paint(img, a, num, nv, skin.glyph, 0)
    ring = _grow(tab | bracket) & ~(tab | bracket) & (YY >= 56) & ~a
    img[ring] = INK
    a |= ring


def _draw(*, light, press, rune_lit, sun, objects, glow, plate_lit, rim, rings=(), beams=0.0, phase=0.0,
          skin: Skin = CLAUDE) -> Image.Image:
    img = np.zeros((H, W, 3), np.uint8)
    a = np.zeros((H, W), bool)
    rl = np.zeros((H, W))
    marked = np.zeros((H, W), bool)
    for k, x, y in skin.marks:
        rl[y, x] = rune_lit[k]
        marked[y, x] = True
    rune_glow = np.zeros((H, W))
    for k, x, y in skin.marks:
        if rune_lit[k] > 0.3:
            rune_glow += rune_lit[k] * 0.09 * np.exp(-((XX - x) ** 2 + (YY - y) ** 2) / 4.0)
    band = (E >= 1) & (E <= 6)
    _paint(img, a, band, skin.texture(light, press) + rune_glow, skin.band, 0.5)
    carved = band & marked
    _paint(img, a, carved & (rl <= 0.3), np.full((H, W), 0.0), skin.band, 0)
    _paint(img, a, carved & (rl > 0.3), 0.2 + rl * 0.55 + np.where(SIDE == 0, 0.1, 0), skin.glyph, 0)
    for sx in (4, CELL - 5):
        for sy in (4, CELL - 5):
            stud, sv = skin.stud(sx, sy, light)
            _paint(img, a, stud, sv, skin.glyph, 0)
            img[_grow(stud) & ~stud & band] = skin.band[0]
    well = E >= 8
    shade = np.where((E <= 9) & ((SIDE == 0) | (SIDE == 3)), -0.12, 0) - (0.1 if press else 0)
    vig = 0.04 - np.hypot(XX - C, YY - C) / 75
    _paint(img, a, well, vig + shade + _glow(glow, rings, beams, phase) * 0.9, skin.well)
    lip = E == 7
    img[lip] = LIP
    a |= lip
    things = np.zeros((H, W), bool)
    for mask, v, ramp, *dither in objects:
        _paint(img, a, mask & well, v, ramp, dither[0] if dither else 0.25)
        things |= mask & well
    if sun is not None:
        sm, sv = _sun(*sun)
        _paint(img, a, sm & well & ~things, sv, SUN, 0)
        things |= sm & well
    ring = _grow(things) & ~things & well
    img[ring] = np.minimum(img[ring], skin.edge).astype(np.uint8)
    outline = E == 0
    img[outline] = rim if rim else INK
    a |= outline
    _plate(img, a, light, plate_lit, skin)
    out = np.zeros((H, W, 4), np.uint8)
    out[..., :3] = img
    out[..., 3] = a * 255
    return Image.fromarray(out, "RGBA")


def _idle(i: int, hover: bool = False) -> Image.Image:
    p = 2 * math.pi * i / FRAMES["idle"]
    breath = 0.5 + 0.5 * math.sin(p)
    lit = [0.0] * 16
    head = (i * 2) % 16
    for back, amt in ((0, 1.0), (1, 0.75), (2, 0.45)):
        lit[(head - back) % 16] = amt
    if hover:
        lit = [1.0] * 16
    motes = []
    for k, (mx, my) in enumerate(((16, 44), (38, 40), (29, 47))):
        ph = ((i + k * 3) % 8) / 8
        motes.append((mx + math.sin(ph * 6 + k) * 1.2, my - ph * 10, 0.5 * math.sin(math.pi * ph), 0.8))
    glow = [(C, C, (1.05 if hover else 0.9) + 0.12 * breath, 10.5 + 1.2 * breath)] + motes
    rays = 15.5 + (1.0 if hover else 0.0) + (0.6 if breath > 0.6 else 0.0)
    return _draw(
        light=0.08 if hover else 0.0, press=False, rune_lit=lit, sun=(C, C, rays, 11.0, 0.05 * breath),
        objects=[], glow=glow, beams=1.0 if hover else 0.8, phase=p,
        plate_lit=1.0 if hover else 0.4 + 0.3 * breath, rim=HOVER_RIM if hover else None,
    )


def _pressed() -> Image.Image:
    return _draw(
        light=-0.06, press=True, rune_lit=[1.0] * 16, sun=(C, C + 1, 13.5, 10.0, 0.18), objects=[],
        glow=[(C, C + 1, 1.05, 7.5)], beams=0.18, plate_lit=1.0, rim=HOVER_RIM,
    )


# (kind, size, light, orb radius under a star, shock ring radius): sun rays, orb, star, then the split's half gap.
SEQ = [
    ("sun", 11.0, 1.0, 0, 0), ("sun", 8.0, 1.1, 0, 0), ("orb", 7.0, 1.2, 0, 10.0), ("star", 10.0, 1.25, 5.0, 5.0),
    ("star", 17.0, 1.3, 0, 9.0), ("star", 13.5, 1.15, 0, 14.0), ("star", 8.0, 1.0, 5.5, 19.0),
    ("split", 2.5, 1.0, 0, 0), ("split", 5.0, 0.95, 0, 0), ("split", 7.0, 0.9, 0, 0), ("split", 8.8, 0.9, 0, 0),
    ("split", 10.0, 0.85, 0, 0),
]


def _handover(i: int) -> Image.Image:
    kind, n, amt, r, rho = SEQ[i]
    lit = [1.0 if k < round(16 * (i + 1) / len(SEQ)) else 0.0 for k in range(16)]
    sun, objects, rings = None, [], []
    glow = [(C, C, amt, 9.0 + i * 0.3)]
    if kind == "sun":
        sun = (C, C, n, min(n, 9.5), 0.25 + 0.1 * i)
    elif kind == "orb":
        m, v = _orbs([(C, C)], n)
        objects.append((m, v + 0.08, SUN))
        rings.append((C, C, rho, 0.5))
    elif kind == "star":
        m, v = _star(C, C, n, b=n * 0.42 if n > 12 else 0.0)
        om, ov = _orbs([(C, C)], r) if r else (np.zeros((H, W), bool), 0)
        objects += [(om, ov + 0.2, SUN), (m & ~om, v, SUN)]
        rings.append((C, C, rho, 0.6 - 0.1 * (i - 3)))
    else:
        r = 6.0 - min(n, 8.0) * 0.12
        pts = [(C - n, C), (C + n, C)]
        m, v = _orbs(pts, r)
        objects.append((m, v + (0.08 if n > 8 else 0.0), SUN))
        glow = [(x, y, amt, 7.5) for x, y in pts]
        if n > 8:
            sm, sv = _star(C, C, 3.2 if n < 9.5 else 2.2, flare=False)
            objects.append((sm & ~m, sv, GOLD))
    return _draw(
        light=0.04, press=False, rune_lit=lit, sun=sun, objects=objects, glow=glow, rings=rings,
        plate_lit=1.0 if i == len(SEQ) - 1 else 0.5, rim=HOVER_RIM,
    )


@lru_cache(maxsize=32)
def frame(state: str, i: int = 0) -> Image.Image:
    """One frame of the button at 1x; ``i`` wraps within the state's frame count."""
    i %= FRAMES[state]
    if state == "idle":
        return _idle(i)
    if state == "hover":
        return _idle(0, hover=True)
    if state == "pressed":
        return _pressed()
    return _handover(i)


def frames(state: str) -> list[Image.Image]:
    return [frame(state, i) for i in range(FRAMES[state])]


ROW_SCALE, ROW_PAD = 1, 6
ROW_SHRINK = 0.9  # T2767: 10 % under T2716's 1x row
ROW_W, ROW_H = round(W * ROW_SCALE * ROW_SHRINK), round(H * ROW_SCALE * ROW_SHRINK)


def row_box(pad: int = ROW_PAD) -> tuple[int, int]:
    """The compact Wake row's size in pixels: three cells with ``pad`` between them."""
    return 3 * ROW_W + 2 * pad, ROW_H


def row_cell(img: Image.Image) -> Image.Image:
    """A frame at the row's size: ``ROW_SHRINK`` of the 1x art, Lanczos on premultiplied alpha (Pillow's RGBA
    resize), the cleanest of the filters for a 0.9 step; an image wider than a cell (the mitosis) keeps its ratio."""
    size = (round(img.width * ROW_SCALE * ROW_SHRINK), round(img.height * ROW_SCALE * ROW_SHRINK))
    return img if size == img.size else img.resize(size, Image.LANCZOS)


def scaled(img: Image.Image, k: int) -> Image.Image:
    """Integer upscale, nearest neighbour, so pixels stay square."""
    return img.resize((img.width * k, img.height * k), Image.NEAREST)
