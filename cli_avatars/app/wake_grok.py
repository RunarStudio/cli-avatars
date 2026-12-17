"""WAKE-BUTTONS: the Grok · Wake button at 1x: dark violet stone, star sigils, an orbital ring round a core. No Tk.

Same cell, plate and states as ``wake_art`` (Claude); ``dispatch`` is Grok's sequence: the ring falls into a dark
circle, a four-point flash breaks it, a violet burst.
"""

from __future__ import annotations

import math
from functools import lru_cache

import numpy as np
from PIL import Image

from cli_avatars.app.wake_art import XX, YY, C, E, H, Skin, W, _diamond, _draw, _hash, _orbs, _rune_cells, _star, _stone

FRAMES = {"idle": 8, "hover": 1, "pressed": 1, "dispatch": 12}

SLATE = [(22, 10, 38), (44, 20, 72), (70, 34, 108), (100, 54, 148), (138, 84, 190), (184, 132, 228)]
LILAC = [(84, 30, 128), (132, 52, 192), (180, 96, 240), (222, 166, 255), (250, 238, 255)]
WELL = [(7, 4, 13), (16, 7, 28), (30, 11, 52), (50, 17, 82), (78, 27, 120), (114, 44, 166), (162, 86, 214)]
NOVA = [(46, 14, 82), (84, 26, 140), (126, 46, 198), (168, 84, 240), (206, 136, 252), (234, 196, 255), (252, 244, 255)]
EDGE = (30, 8, 46)
RIM = (122, 58, 178)
TILT = -0.32

SIGILS = [
    (".XX", "X..", "X..", ".XX"),
    (".X.", "XXX", ".X.", "..."),
    ("XXX", "..X", "X.X", "XXX"),
    ("X..", "...", ".X.", "..X"),
    (".X.", "X.X", ".X.", "..."),
    ("XX.", "..X", "..X", "XX."),
    ("X.X", ".X.", "X.X", "..."),
    ("XXX", "X..", "X.X", "XXX"),
]


def _void_stone(light: float, press: bool) -> np.ndarray:
    """Claude's chiselled stone, darker and smoother, with glints of violet crystal in it."""
    v = _stone(light, press) * 0.92 + 0.02
    fleck = _hash(YY * 71 + XX * 13 + 9)
    return np.where((E >= 2) & (E <= 5) & (fleck > 0.975), v + 0.34, v)


def _gem(sx: int, sy: int, light: float):
    """A corner stud: Claude's diamond cut as a violet gem with a bright heart."""
    m, v = _diamond(sx, sy, light)
    return m, np.where((XX == sx) & (YY == sy), 1.0, v)


SKIN = Skin(SLATE, LILAC, WELL, EDGE, _rune_cells(SIGILS), _void_stone, _gem)
STARS = (E >= 9) & (_hash(YY * 977 + XX * 31 + 5) > 0.975)


def _starfield(i: int, amt: float = 1.0):
    """Faint fixed stars in the well; each twinkles on its own beat."""
    beat = _hash(YY * 7 + XX * 3 + i * 101)
    return STARS, np.where(beat > 0.7, 0.62, 0.34) * amt, NOVA, 0


def _ring(a: float, b: float, spark: float | None = None, amt: float = 1.0):
    """A tilted orbital ring: (back half, front half, values), lit on its near side, a spark and its trail."""
    u = (XX - C) * math.cos(TILT) + (YY - C) * math.sin(TILT)
    w = -(XX - C) * math.sin(TILT) + (YY - C) * math.cos(TILT)
    rho2 = (u / a) ** 2 + (w / b) ** 2
    grad = 2 * np.hypot(u / a**2, w / b**2) + 1e-6
    d = (rho2 - 1) / grad
    band = (d > -1.3) & (d < 1.0)
    phi = np.arctan2(w / b, u / a)
    v = 0.56 + 0.2 * np.sin(phi) + np.where(np.abs(d + 0.15) < 0.4, 0.18, 0) - np.where(w < 0, 0.16, 0)
    if spark is not None:
        lag = (spark - phi) % (2 * math.pi)
        v = np.where(lag < 0.3, 1.0, np.where(lag < 1.4, v + 0.36 * (1 - lag / 1.4), v))
    outer = np.abs((np.sqrt(rho2) - 1.3) * b) < 0.42
    v = np.where(outer & ~band, 0.3, v) * amt
    return (band | outer) & (w < 0), (band | outer) & (w >= 0), v


def _orbit(a: float, b: float, core: float, spark=None, lift: float = 0.0, amt: float = 1.0):
    """The emblem: back of the ring, the core, then the front of the ring over it."""
    back, front, rv = _ring(a, b, spark, amt)
    cm, cv = _orbs([(C, C)], core)
    return [(back & ~cm, rv, NOVA, 0), (cm, cv + 0.12 + lift, NOVA), (front, rv + lift, NOVA, 0)]


def _spikes(r0: float, long: float, short: float, amt: float = 1.0):
    """Thin light spikes of a burst: sixteen, long and short in turn, fading outwards."""
    m = np.zeros((H, W), bool)
    v = np.zeros((H, W))
    for k in range(16):
        a = k * math.pi / 8 + math.pi / 16
        reach = long if k % 2 == 0 else short
        for t in np.arange(r0, reach, 0.5):
            x, y = int(math.floor(C + t * math.cos(a) + 0.5)), int(math.floor(C + t * math.sin(a) + 0.5))
            if 0 <= x < W and 0 <= y < H and not m[y, x]:
                m[y, x] = True
                v[y, x] = (0.95 - (t - r0) / max(reach - r0, 1) * 0.6) * amt
    return m, v


def _sparks(r: float, n: int = 8, amt: float = 0.85):
    """Loose motes thrown out of the flash, on a ring of radius ``r``."""
    m = np.zeros((H, W), bool)
    for k in range(n):
        a = k * 2 * math.pi / n + 0.4 + 0.3 * math.sin(k * 2.7)
        rr = r * (0.85 + 0.3 * _hash(np.array(k * 17)))
        m |= (XX == round(C + rr * math.cos(a))) & (YY == round(C + rr * math.sin(a)))
    return m, np.full((H, W), amt), NOVA, 0


def _idle(i: int, hover: bool = False):
    p = 2 * math.pi * i / FRAMES["idle"]
    breath = 0.5 + 0.5 * math.sin(p)
    lit = [0.0] * 16
    head = (i * 2) % 16
    for back, amt in ((0, 1.0), (1, 0.8), (2, 0.55), (3, 0.35)):
        lit[(head - back) % 16] = amt
    if hover:
        lit = [1.0] * 16
    spark = p - math.pi / 2
    objects = [_starfield(i, 1.2 if hover else 1.0)]
    objects += _orbit(15.5, 5.6, 4.6 + 0.4 * breath, spark, 0.1 if hover else 0.0, 1.12 if hover else 1.0)
    u, w = 15.5 * math.cos(spark), 5.6 * math.sin(spark)
    sx, sy = C + u * math.cos(TILT) - w * math.sin(TILT), C + u * math.sin(TILT) + w * math.cos(TILT)
    glow = [(C, C, (1.0 if hover else 0.85) + 0.12 * breath, 8.0 + 1.0 * breath), (sx, sy, 0.5, 2.4)]
    glow += [(C + k * 15 * math.cos(TILT), C + k * 15 * math.sin(TILT), 0.16, 3.0) for k in (-1, 1)]
    return _draw(
        light=0.08 if hover else 0.0, press=False, rune_lit=lit, sun=None, objects=objects, glow=glow,
        plate_lit=1.0 if hover else 0.4 + 0.3 * breath, rim=RIM if hover else None, skin=SKIN,
    )


def _pressed():
    objects = [_starfield(0)] + _orbit(14.0, 4.2, 4.2, -math.pi / 2, 0.2)
    return _draw(
        light=-0.06, press=True, rune_lit=[1.0] * 16, sun=None, objects=objects,
        glow=[(C, C + 1, 1.05, 6.5)], plate_lit=1.0, rim=RIM, skin=SKIN,
    )


# (kind, size, light, shock ring radius): the ring falls in, the dark circle, the flash, the burst grows.
SEQ = [
    ("orbit", 12.0, 1.0, 0), ("orbit", 7.0, 1.15, 0), ("void", 9.0, 0.7, 12.0), ("crack", 8.5, 0.8, 0),
    ("flash", 15.0, 1.3, 9.0), ("flash", 12.0, 1.15, 14.0), ("flash", 7.0, 1.0, 19.0),
    ("burst", 4.0, 1.0, 0), ("burst", 5.0, 1.1, 10.0), ("burst", 6.0, 1.15, 13.5), ("burst", 6.5, 1.1, 17.0),
    ("burst", 7.0, 1.05, 0),
]


def _dispatch(i: int):
    kind, n, amt, rho = SEQ[i]
    lit = [1.0 if k < round(16 * (i + 1) / len(SEQ)) else 0.0 for k in range(16)]
    glow, rings, objects = [(C, C, amt, 9.0 + i * 0.3)], [], [_starfield(i)]
    if rho:
        rings.append((C, C, rho, 0.6 - 0.08 * max(0, i - 4)))
    if kind == "orbit":
        objects += _orbit(n, n * 0.37, 5.0 - i, -math.pi / 2 + i, 0.3 + 0.2 * i)
    elif kind in ("void", "crack"):
        d = np.hypot(XX - C, YY - C)
        disc = d <= n
        objects.append((disc, np.where(d > n - 1.2, 0.78, 0.02), NOVA, 0))
        objects.append(((d > n + 2.4) & (d < n + 3.4) & (_hash(np.round(np.arctan2(YY - C, XX - C) * 9)) > 0.3),
                        np.full((H, W), 0.4), NOVA, 0))
        glow = [(C, C, amt, 12.0)]
        if kind == "crack":
            sm, sv = _star(C, C, 4.0, flare=False)
            objects.append((sm, sv + 0.1, NOVA, 0))
    elif kind == "flash":
        m, v = _star(C, C, n, b=n * 0.4 if n > 11 else 0.0)
        objects.append(_sparks(n + 3.0 + (i - 4) * 2.5))
        if n < 10:
            cm, cv = _orbs([(C, C)], 4.0)
            objects.append((cm, cv + 0.25, NOVA))
            m &= ~cm
        objects.append((m, v, NOVA))
    else:
        sm, sv = _spikes(n + 1.0, n * 2.5, n * 1.6, 0.9 if i < 11 else 1.0)
        objects.append((sm, sv, NOVA, 0))
        if i == len(SEQ) - 1:
            d = np.hypot(XX - C, YY - C)
            objects.append(((np.abs(d - (n + 2.2)) < 0.55), np.full((H, W), 0.7), NOVA, 0))
        cm, cv = _orbs([(C, C)], n)
        objects.append((cm, cv + 0.32, NOVA))
        if i >= 9:
            objects.append(_sparks(n * 2.6, 6, 0.6))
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
    return _dispatch(i)


def frames(state: str) -> list[Image.Image]:
    return [frame(state, i) for i in range(FRAMES[state])]
