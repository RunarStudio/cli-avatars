"""WAKE-BUTTONS: the Cursor · Wake button at 1x: blued steel frame, cyan circuits, a crystal cursor-prism. No Tk.

Same cell, plate and states as ``wake_art`` (Claude); ``handover`` is New chat · Handover: crystal pyramid,
prismatic hourglass, twin crystals.
"""

from __future__ import annotations

import math
from functools import lru_cache

import numpy as np
from PIL import Image

from cli_avatars.app.wake_art import CELL, NOISE, SIDE, XX, YY, C, E, H, Skin, W, _draw, _hash, _star

FRAMES = {"idle": 8, "hover": 1, "pressed": 1, "handover": 12}

STEEL = [(10, 18, 36), (20, 36, 66), (32, 58, 98), (48, 88, 136), (74, 126, 176), (128, 182, 220)]
CYAN = [(16, 62, 104), (26, 112, 166), (44, 174, 220), (136, 228, 252), (234, 252, 255)]
WELL = [(5, 8, 17), (8, 15, 32), (11, 26, 54), (15, 42, 82), (20, 64, 118), (32, 100, 162), (68, 156, 212)]
ICE = [(12, 30, 70), (20, 56, 124), (28, 94, 180), (48, 142, 224), (106, 194, 248), (186, 234, 255), (244, 252, 255)]
EDGE = (6, 20, 46)
RIM = (36, 120, 178)
SPECTRUM = ([(240, 112, 214)], [(252, 222, 120)], [(130, 244, 200)])

# One side's traces, depth 2..5 down the rows, s = 9..46 along: pads, jogs, stubs and vias.
TRACE = (
    "..................o...................",
    "OOXXXXXX..........X.......XXXXXXXXXOO.",
    "OO.....XXXXXXXXXXXX.......X........OO.",
    "............X.............XXXXX.......",
)


def _trace_cells() -> list[tuple[int, int, int]]:
    """Every trace pixel as (segment, x, y); four segments a side, clockwise from the top left like Claude's runes."""
    out = []
    for side in range(4):
        for depth, row in enumerate(TRACE, start=2):
            for col, ch in enumerate(row):
                if ch == ".":
                    continue
                s = 9 + col
                far, back = CELL - 1 - depth, CELL - 1 - s
                x, y = [(s, depth), (far, s), (back, far), (depth, back)][side]
                out.append((side * 4 + col * 4 // len(row), x, y))
    return out


def _metal(light: float, press: bool) -> np.ndarray:
    """Band values: brushed steel streaks per plate, a top-left sheen, sharp bevels and mitred plate seams."""
    along = np.where((SIDE == 0) | (SIDE == 2), XX, YY)
    plate = np.searchsorted(np.array([20, 36]), along)
    v = 0.44 + light + (_hash(E * 53 + SIDE * 7 + plate * 311) - 0.5) * 0.14 + NOISE * 0.04
    v += 0.14 * (1 - (XX + YY) / CELL)
    tl = (SIDE == 0) | (SIDE == 3)
    v = np.where(E == 1, v + np.where(tl, 0.38, -0.26) * (-1 if press else 1), v)
    v = np.where(E == 2, v + np.where(tl, 0.12, -0.06), v)
    v = np.where(E == 6, v + np.where(tl, -0.36, 0.24), v)
    face = (E >= 2) & (E <= 5)
    for c in (20, 36):
        v = np.where(face & (along == c), 0.02, v)
        v = np.where(face & (along == c + 1), v + 0.2, v)
    return v


def _bolt(sx: int, sy: int, light: float):
    """A corner bolt: an octagonal cyan head with a dark socket."""
    dx, dy = np.abs(XX - sx), np.abs(YY - sy)
    m = (np.maximum(dx, dy) <= 2) & (dx + dy <= 3)
    v = 0.55 + 0.25 * np.sign((sx - XX) + (sy - YY)) + light
    return m, np.where((dx == 0) & (dy == 0), 0.0, v)


SKIN = Skin(STEEL, CYAN, WELL, EDGE, _trace_cells(), _metal, _bolt)


def _poly(pts) -> np.ndarray:
    """Pixels whose centres fall inside the polygon (even-odd)."""
    m = np.zeros((H, W), bool)
    for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1], strict=True):
        if y1 == y2:
            continue
        cross = (y1 > YY) != (y2 > YY)
        m ^= cross & (XX < (x2 - x1) * (YY - y1) / (y2 - y1) + x1)
    return m


def _side(p, q) -> np.ndarray:
    """Which side of the line p→q each pixel centre lies on (signed, in pixels)."""
    (x1, y1), (x2, y2) = p, q
    return ((x2 - x1) * (YY - y1) - (y2 - y1) * (XX - x1)) / math.hypot(x2 - x1, y2 - y1)


def _facets(faces, lift: float = 0.0, glint=None):
    """A faceted crystal: ``faces`` are (polygon, base value); lit top-left edges, dark lower-right ones, a glint."""
    m = np.zeros((H, W), bool)
    v = np.zeros((H, W))
    for pts, base in faces:
        fm = _poly(pts) & ~m
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        v = np.where(fm, base + lift - ((XX - cx) + (YY - cy)) * 0.018, v)
        m |= fm
    up = np.zeros((H, W), bool)
    up[1:, :] = ~m[:-1, :]
    left = np.zeros((H, W), bool)
    left[:, 1:] = ~m[:, :-1]
    down = np.zeros((H, W), bool)
    down[:-1, :] = ~m[1:, :]
    right = np.zeros((H, W), bool)
    right[:, :-1] = ~m[:, 1:]
    v = np.where(m & (up | left), np.maximum(v + 0.3, 0.86), v)
    v = np.where(m & (down | right) & ~(up | left), v - 0.18, v)
    if glint is not None:
        (gx, gy), (dx, dy) = glint
        v = np.where(m & (np.abs((XX - gx) * dx + (YY - gy) * dy) < 1.1), v + 0.4, v)
    return m, v


def _prism(ox: float, oy: float, s: float = 1.12, lift: float = 0.0, glint=None):
    """The cursor-prism: an arrowhead pointing up-left, two facets split on its ridge, a dark extruded side."""
    pts = [(0, 0), (1.2, 23), (8.4, 13.4), (20.5, 15.2)]
    tip, low, notch, wing = [(ox + x * s, oy + y * s) for x, y in pts]
    side = _poly([(x + 1, y + 1) for x, y in (tip, low, notch, wing)])
    m, v = _facets([([tip, low, notch], 0.6), ([tip, notch, wing], 0.36)], lift, glint)
    ridge = (np.abs(_side(tip, notch)) < 0.5) & m & (YY > tip[1] + 1)
    v = np.where(ridge, v + 0.22, v)
    v = np.where(side & ~m, 0.12, v)
    return m | side, v


def _pyramid(a: float, lift: float = 0.0):
    apex, front = (C, C - a), (C + a * 0.16, C + a * 0.8)
    bl, br = (C - a * 0.95, C + a * 0.62), (C + a * 0.95, C + a * 0.62)
    return _facets([([apex, bl, front], 0.62), ([apex, front, br], 0.34)], lift)


def _hourglass(h: float, lift: float = 0.0):
    """Two pyramids tip to tip, each split into a lit and a shaded face on the vertical ridge."""
    w, waist = h * 0.72, 0.9
    faces = []
    for sgn in (-1, 1):
        rim, neck = C + sgn * h, C + sgn * 0.5
        faces += [([(C - w, rim), (C, rim + sgn * 1.4), (C, neck), (C - waist, neck)], 0.64),
                  ([(C, rim + sgn * 1.4), (C + w, rim), (C + waist, neck), (C, neck)], 0.36)]
    return _facets(faces, lift)


def _twins(gap: float, h: float):
    """Two hexagonal crystals ``gap`` from the centre each, three faces apiece; close together they still touch."""
    m = np.zeros((H, W), bool)
    v = np.zeros((H, W))
    for cx in (C - gap, C + gap):
        w = 4.2
        top, bot = C - h, C + h
        faces = [([(cx, top), (cx - w, top + 3), (cx - w, bot - 3), (cx - 1.4, bot)], 0.62),
                 ([(cx, top), (cx - 1.4, bot), (cx + 1.6, bot - 1), (cx + w * 0.55, top + 2)], 0.46),
                 ([(cx + w * 0.55, top + 2), (cx + 1.6, bot - 1), (cx + w, bot - 3), (cx + w, top + 3)], 0.3)]
        fm, fv = _facets(faces)
        v = np.where(fm & ~m, fv, v)
        m |= fm
    return m, v


def _spectrum(y: float, reach: float):
    """Light through the prism: a white beam in from the left, a three-colour fan out to the right."""
    out = [((XX < C - 5) & (XX > C - 5 - reach) & (YY == round(y)), np.full((H, W), 0.9), ICE[-2:], 0)]
    for k, ramp in enumerate(SPECTRUM):
        dy = (k - 1) * 0.28
        ray = (XX > C + 5) & (XX < C + 5 + reach) & (np.abs(YY - (y + (XX - C - 5) * dy)) < 0.5)
        out.append((ray, np.full((H, W), 0.5), ramp, 0))
    return out


def _idle(i: int, hover: bool = False):
    p = 2 * math.pi * i / FRAMES["idle"]
    breath = 0.5 + 0.5 * math.sin(p)
    lit = [0.35] * 16
    head = (i * 2) % 16
    for back, amt in ((0, 1.0), (1, 0.7)):
        lit[(head - back) % 16] = amt
    if hover:
        lit = [1.0] * 16
    bob = -1 if breath > 0.65 or hover else 0
    glint = ((16 + 4 * (i - 1), 14 + 4 * (i - 1)), (0.7, 0.7)) if 1 <= i <= 4 and not hover else None
    pm, pv = _prism(16.5, 14.5 + bob, lift=0.1 if hover else 0.0, glint=glint)
    motes = []
    for k, (mx, my) in enumerate(((14, 44), (40, 42), (33, 48))):
        ph = ((i + k * 3) % 8) / 8
        motes.append((mx + (k - 1) * ph * 2, my - ph * 11, 0.5 * math.sin(math.pi * ph), 0.7))
    glow = [(C - 1, C + bob, (1.1 if hover else 0.95) + 0.12 * breath, 10.5 + 1.2 * breath)] + motes
    return _draw(
        light=0.08 if hover else 0.0, press=False, rune_lit=lit, sun=None, objects=[(pm, pv, ICE, 0)], glow=glow,
        plate_lit=1.0 if hover else 0.4 + 0.3 * breath, rim=RIM if hover else None, skin=SKIN,
    )


def _pressed():
    pm, pv = _prism(17.5, 16.0, s=1.04, lift=0.14)
    return _draw(
        light=-0.06, press=True, rune_lit=[1.0] * 16, sun=None, objects=[(pm, pv, ICE, 0)],
        glow=[(C, C + 1, 1.0, 7.5)], plate_lit=1.0, rim=RIM, skin=SKIN,
    )


# (kind, size, light, shock ring radius): the prism charges, folds to a pyramid, the hourglass, the twins part.
SEQ = [
    ("prism", 1.0, 1.0, 0), ("pyramid", 7.0, 1.3, 0), ("pyramid", 10.0, 1.2, 10.0), ("hourglass", 8.0, 1.25, 5.0),
    ("hourglass", 14.0, 1.3, 9.0), ("hourglass", 12.5, 1.15, 14.0), ("hourglass", 9.5, 1.0, 19.0),
    ("twins", 2.2, 1.0, 0), ("twins", 4.4, 0.95, 0), ("twins", 6.4, 0.9, 0), ("twins", 8.2, 0.9, 0),
    ("twins", 9.4, 0.85, 0),
]


def _handover(i: int):
    kind, n, amt, rho = SEQ[i]
    lit = [1.0 if k < round(16 * (i + 1) / len(SEQ)) else 0.35 for k in range(16)]
    glow, rings, objects = [(C, C, amt, 9.0 + i * 0.3)], [], []
    if rho:
        rings.append((C, C, rho, 0.6 - 0.08 * max(0, i - 3)))
    if kind == "prism":
        objects.append((*_prism(16.5, 13.5, lift=0.22, glint=((24, 22), (0.7, 0.7))), ICE, 0))
    elif kind == "pyramid":
        objects.append((*_pyramid(n, lift=0.25 if n < 8 else 0.08), ICE, 0))
    elif kind == "hourglass":
        m, v = _hourglass(n, lift=0.12 if i == 4 else 0.0)
        core = (np.abs(XX - C) <= 1.5) & (np.abs(YY - C) <= 1.5) & m
        objects.append((m, np.where(core, 1.0, v), ICE, 0))
        if i in (4, 5):
            objects += _spectrum(C, 9 if i == 4 else 13)
    else:
        m, v = _twins(n, 8.0 + min(n, 8.2) * 0.35)
        objects.append((m, v + (0.06 if n > 8 else 0.0), ICE, 0))
        glow = [(x, C, amt, 7.0) for x in (C - n, C + n)]
        if n > 8:
            sm, sv = _star(C, C, 3.0 if n < 9 else 2.2, flare=False)
            objects.append((sm & ~m, sv, CYAN))
    return _draw(
        light=0.04, press=False, rune_lit=lit, sun=None, objects=objects, glow=glow, rings=rings,
        plate_lit=1.0 if i == len(SEQ) - 1 else 0.5, rim=RIM, skin=SKIN,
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
