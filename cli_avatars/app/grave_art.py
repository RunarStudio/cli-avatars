"""DUNGEON-MAP.7 cementerio art drawn in code: the still room and its animated layer. No Tk.

``stamp`` paints each graveyard room into the composed rooms image, over the kit's own floor and walls (their tiles
and stones still show): the floor turns to mossy earth but for the worn path an avatar walks between the doors, the
moon falls across it, the lanterns warm the ground under them, then the mounds, grass and the pieces of
``biome_props`` in depth order. ``fx`` is one frame of the layer the desktop lays over it, ``LOOP`` to a loop: low
fog drifting over the ground and around the stones, the lanterns and candles flickering, wisps wandering among the
graves, a glow behind the crypt's grille and a crow looking about.
"""

from __future__ import annotations

import math
import zlib
from functools import lru_cache

import numpy as np
from PIL import Image, ImageDraw

from cli_avatars.app import biome
from cli_avatars.app import grave_px as gp
from cli_avatars.app.park_px import EMBER, FLAME, GLOW, MOSS, MOSS_L, mix

NAME = "cementerio"
LOOP = 48
WALL_UP = 46
FOG = (172, 190, 218)
WISPS = 3
LEDGERS = 6  # flat slabs in the grass, where nothing stands
_EARTH = np.array([0.5, 0.9, 0.66], np.float32)
_MOSSY = np.array([0.5, 1.22, 0.56], np.float32)
_PATH = np.array([0.98, 1.06, 1.04], np.float32)
_WALL = np.array([0.74, 0.92, 0.9], np.float32)
_MOON = np.array([10, 26, 48], np.float32)
_WARM = np.array([1.05, 0.7, -0.25], np.float32)


def _crc(*parts) -> int:
    return zlib.crc32(repr(parts).encode())


def _loc(spec: tuple, u: float, v: float, z: float = 0.0) -> tuple[float, float]:
    """Layer pixel of the room's tile point ``(u, v)``, ``z`` pixels up."""
    left, top = biome.box(spec[1], spec[2])[:2]
    x, y = biome.px(u, v)
    return x - left, y - z - top


def box_at(room: dict) -> tuple[int, int, int, int]:
    """World pixel ``(x, y)`` of the layer's top left for ``room``, and its size."""
    x, y = biome.px(*room["origin"])
    left, top, w, h = biome.box(*room["size"])
    return round(x) + left, round(y) + top, w, h


@lru_cache(maxsize=4)
def _tiles(w: int, h: int) -> tuple[np.ndarray, np.ndarray]:
    """``(u, v)`` of every layer pixel taken as a floor point."""
    left, top, bw, bh = biome.box(w, h)
    ys, xs = np.mgrid[0:bh, 0:bw].astype(np.float32)
    a, b = (xs + left) / biome.HALF_W, (ys + top) / biome.HALF_H
    return (a + b) / 2.0, (b - a) / 2.0


@lru_cache(maxsize=4)
def _noise(w: int, h: int) -> np.ndarray:
    """0..1 per layer pixel, the same on every machine."""
    _left, _top, bw, bh = biome.box(w, h)
    ys, xs = np.mgrid[0:bh, 0:bw].astype(np.uint32)
    n = xs * np.uint32(374761393) + ys * np.uint32(668265263)
    n = (n ^ (n >> np.uint32(13))) * np.uint32(1274126177)
    return ((n ^ (n >> np.uint32(16))) & np.uint32(1023)).astype(np.float32) / 1023.0


def _pieces(spec: tuple) -> list[tuple[str, list[str], float, float]]:
    return [(piece.split(":")[0], piece.split(":")[1:], u, v) for piece, u, v in spec[3]]


def _sprite(kind: str, args: list[str]):
    if kind == "stone":
        return gp.stone(int(args[0]), int(args[1]))
    if kind == "fence":
        return gp.fence(args[0], int(args[1]))
    return getattr(gp, kind)()


@lru_cache(maxsize=8)
def _ground(spec: tuple) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Per layer pixel: the floor's mask, what its colour is multiplied by, what is added, and the path."""
    w, h = spec[1], spec[2]
    u, v = _tiles(w, h)
    grain = _noise(w, h)
    floor = (u >= 1) & (u < w) & (v >= 1) & (v < h)
    far = np.full(u.shape, 9.0, np.float32)
    for au, av, bu, bv in spec[4]:
        du, dv = bu - au, bv - av
        k = np.clip(((u - au) * du + (v - av) * dv) / max(1e-6, du * du + dv * dv), 0, 1)
        far = np.minimum(far, np.hypot(u - au - k * du, v - av - k * dv))
    far = far + (grain - 0.5) * 0.22
    path, rim = far < 0.4, far < 0.56
    patch = (np.sin(u * 1.3 + v * 0.7) + np.sin(u * 0.5 - v * 1.9 + 2.0) + np.sin(u * 2.3 + v * 1.1 + 4.0)) / 6.0 + 0.5
    gain = np.where(path[..., None], _PATH, np.where(rim[..., None], _EARTH * 0.8,
                                                     np.where((patch > 0.56)[..., None], _MOSSY, _EARTH)))
    gain = gain * (0.86 + 0.2 * grain[..., None])
    moon = np.exp(-(((u - 0.55 * v - w * 0.22) / (w * 0.2)) ** 2))
    edge = np.minimum(np.minimum(u - 1, w - u), np.minimum(v - 1, h - v))
    gain = gain * (0.72 + 0.28 * np.clip(edge / 2.5, 0, 1) + 0.3 * moon)[..., None]
    add = moon[..., None] * _MOON
    ys, xs = np.mgrid[0:u.shape[0], 0:u.shape[1]].astype(np.float32)
    for kind, _args, pu, pv in _pieces(spec):
        if kind in ("lantern", "candles"):
            x, y = _loc(spec, pu, pv)
            r, k = (40.0, 0.62) if kind == "lantern" else (13.0, 0.4)
            x += gp.LAMP[0] if kind == "lantern" else 0
            lit = k * np.exp(-(((xs - x) / r) ** 2 + ((ys - y) / (r * 0.6)) ** 2))
            gain = gain * (1.0 + lit[..., None] * _WARM)
            add = add + lit[..., None] * np.array([44, 26, 0], np.float32)
    specks = np.where((grain > 0.975) & ~path, 1, np.where((grain < 0.03) & ~path, 2, 0))
    add = add + (specks == 1)[..., None] * np.array([26, 46, 20], np.float32) \
        - (specks == 2)[..., None] * np.array([14, 14, 16], np.float32)
    return floor, gain.astype(np.float32), add.astype(np.float32), rim


@lru_cache(maxsize=4)
def _walls(w: int, h: int) -> np.ndarray:
    """The two back walls above the floor."""
    left, top, bw, bh = biome.box(w, h)
    spec = (NAME, w, h)
    a, b, c = _loc(spec, 0, h), _loc(spec, 0, 0), _loc(spec, w, 0)
    mask = Image.new("L", (bw, bh), 0)
    ImageDraw.Draw(mask).polygon([a, (a[0], a[1] - WALL_UP), (b[0], b[1] - WALL_UP), (c[0], c[1] - WALL_UP), c,
                                  _loc(spec, w, 1), _loc(spec, 1, 1), _loc(spec, 1, h)], fill=255)
    return np.asarray(mask) > 0


@lru_cache(maxsize=8)
def _still(spec: tuple) -> tuple[Image.Image, np.ndarray]:
    """The mounds, grass and pieces on a clear layer, and the mask of what stands clear of the fog."""
    w, h = spec[1], spec[2]
    size = biome.box(w, h)[2:]
    image = Image.new("RGBA", size, (0, 0, 0, 0))
    pieces = _pieces(spec)
    for n, (kind, _args, u, v) in enumerate(pieces):
        if kind == "stone":
            _lay(image, gp.mound(_crc(spec[3][n]) % 5), _loc(spec, u, v))
    path = _ground(spec)[3]
    taken = {t for piece, u, v in spec[3] for t in biome.tiles({"piece": piece, "at": [u, v]})}
    slabs = 0
    for n in range(8 * LEDGERS):
        u, v = 1 + _crc("lu", n, spec[3][:2]) % (w - 1), 1 + _crc("lv", n, spec[3][:2]) % (h - 2)
        x, y = (round(k) for k in _loc(spec, u + 0.5, v + 0.7))
        if slabs < LEDGERS and not {(u, v - 1), (u, v), (u, v + 1)} & taken and not path[y, x]:
            taken.update({(u, v), (u, v + 1)})
            slabs += 1
            _lay(image, gp.ledger(n), _loc(spec, u + 0.5, v))
    px = image.load()
    for n in range(w * h):
        u = 1.2 + (_crc("gu", n, spec[3][:2]) % 1000) / 1000.0 * (w - 1.5)
        v = 1.2 + (_crc("gv", n) % 1000) / 1000.0 * (h - 1.5)
        x, y = (round(k) for k in _loc(spec, u, v))
        if path[min(y, size[1] - 1), min(x, size[0] - 1)]:
            continue
        for dx, tall in ((-1, 2), (0, 3 + n % 2), (1, 2)):
            for up in range(tall):
                tip = up == tall - 1
                _put(px, size, x + dx + tip * (dx or n % 3 - 1), y - up, MOSS_L if tip else MOSS)
    tall = Image.new("L", size, 0)
    order = sorted(pieces, key=lambda p: (-1.0 if p[0] == "crypt" else p[2] + p[3]))
    for kind, args, u, v in order:
        sprite = _sprite(kind, args)
        at = _loc(spec, u, v)
        _lay(image, sprite, at)
        if kind != "pit":
            alpha = sprite.image.getchannel("A").point(lambda a: 255 if a == 255 else 0)
            tall.paste(255, (round(at[0]) - sprite.ax, round(at[1]) - sprite.ay), alpha)
    clear = np.asarray(tall) > 0
    return image, clear & np.roll(clear, -5, axis=0)


def _lay(image: Image.Image, sprite, at) -> None:
    image.alpha_composite(sprite.image, (round(at[0]) - sprite.ax, round(at[1]) - sprite.ay))


def stamp(image, layout: dict | None) -> int:
    """Paint every graveyard room of ``layout`` into ``image`` (the composed rooms at 1x); how many."""
    count = 0
    left, top = image.info.get("origin", (0, 0))
    for room in biome.rooms(layout):
        if room[biome.KEY] != NAME:
            continue
        count += 1
        spec = biome.spec(room)
        x, y, w, h = box_at(room)
        x, y = x - left, y - top
        a, b = max(0, x), max(0, y)
        c, d = min(image.width, x + w), min(image.height, y + h)
        if a >= c or b >= d:
            continue
        cut = (slice(b - y, d - y), slice(a - x, c - x))
        part = np.asarray(image.crop((a, b, c, d))).astype(np.float32)
        floor, gain, add, _path = _ground(spec)
        there = part[..., 3] > 0
        rgb = part[..., :3]
        earth = np.clip(rgb * gain[cut] + add[cut], 0, 255)
        wall = np.clip(rgb * _WALL, 0, 255)
        rgb = np.where((floor[cut] & there)[..., None], earth,
                       np.where((_walls(*room["size"])[cut] & there)[..., None], wall, rgb))
        part[..., :3] = rgb
        image.paste(Image.fromarray(part.astype(np.uint8), "RGBA"), (a, b))
        layer = Image.new("RGBA", image.size, (0, 0, 0, 0))
        layer.paste(_still(spec)[0], (x, y))
        image.alpha_composite(layer)
    return count


def _fog(spec: tuple, t: float) -> np.ndarray:
    """The fog's alpha per layer pixel at ``t`` of the loop: banks that drift across the ground, dithered."""
    w, h = spec[1], spec[2]
    u, v = _tiles(w, h)
    tau = math.tau
    across, down = u - v, u + v  # screen x and y, in tiles
    bank = (np.sin(tau * (across / 9.0 - t)) + 0.7 * np.sin(tau * (across / 4.5 + down / 7.0 + 2 * t) + 1.3)
            + 0.5 * np.sin(tau * (down / 5.0 - across / 14.0 - t) + 4.0)) / 4.4 + 0.5
    inside = (u > 0.8) & (u < w) & (v > 0.8) & (v < h) & ~_still(spec)[1]
    ys, xs = np.mgrid[0:u.shape[0], 0:u.shape[1]]
    checker = (xs + ys) % 2 == 0
    lines = ys % 2 == 0
    alpha = np.where(bank > 0.8, 70, np.where(bank > 0.7, np.where(checker, 70, 44), np.where(
        bank > 0.62, np.where(lines, 44, 26), np.where(bank > 0.54, np.where(lines, 30, 0), 0))))
    return np.where(inside, alpha, 0).astype(np.uint8)


def _haze(px, size, at, radius: float, peak: int, colour) -> None:
    """A dithered glow, as the Forja's."""
    cx, cy = at
    for y in range(max(0, int(cy - radius * 0.7)), min(size[1], int(cy + radius * 0.7) + 1)):
        for x in range(max(0, int(cx - radius)), min(size[0], int(cx + radius) + 1)):
            d = ((x - cx) / radius) ** 2 + ((y - cy) / (radius * 0.7)) ** 2
            if d < 1.0 and ((x + y) % 2 == 0 or d < 0.3):
                alpha = int(peak * (1.0 - d) ** 2)
                if alpha > 5:
                    old = px[x, y]
                    px[x, y] = (*mix(old, colour, alpha / (alpha + old[3])), max(alpha, old[3]))


def _put(px, size, x: float, y: float, colour, alpha: int = 255) -> None:
    x, y = round(x), round(y)
    if 0 <= x < size[0] and 0 <= y < size[1]:
        px[x, y] = (*colour[:3], alpha)


@lru_cache(maxsize=2 * LOOP)
def _frame(spec: tuple, step: int) -> Image.Image:
    t = step / LOOP
    size = biome.box(spec[1], spec[2])[2:]
    alpha = _fog(spec, t)
    data = np.zeros((size[1], size[0], 4), np.uint8)
    data[..., :3] = FOG
    data[..., 3] = alpha
    image = Image.fromarray(data, "RGBA").copy()
    px = image.load()
    pieces = _pieces(spec)
    stones = [p for p in pieces if p[0] == "stone"]
    for n, (kind, _args, u, v) in enumerate(pieces):
        x, y = _loc(spec, u, v)
        if kind == "lantern":
            flick = (_crc("lf", n, step) % 100) / 100.0
            lx, ly = x + gp.LAMP[0], y + gp.LAMP[1]
            _haze(px, size, (lx, ly + 2), 17 + 4 * flick, int(96 + 50 * flick), GLOW)
            for dx, dy, tone in ((0, 0, FLAME), (0, -1, FLAME if flick > 0.4 else GLOW), (0, 1, GLOW),
                                 (-1, 0, GLOW), (1, 0, GLOW), (0, -2, GLOW if flick > 0.7 else EMBER)):
                _put(px, size, lx + dx, ly + dy, tone)
        elif kind == "candles":
            for i, (dx, dy) in enumerate(gp.FLAMES):
                flick = _crc("cf", n, i, step) % 4
                _haze(px, size, (x + dx, y + dy), 5 + flick * 0.5, 90, GLOW)
                _put(px, size, x + dx, y + dy, FLAME)
                _put(px, size, x + dx + (flick == 3) - (flick == 0), y + dy - 1, GLOW)
        elif kind == "crypt":
            wx, wy = _loc(spec, u + gp.WINDOW[0], v + 1.0, gp.WINDOW[1])
            pulse = 0.5 + 0.5 * math.sin(math.tau * 2 * t)
            _haze(px, size, (wx - 0.5, wy - 0.5), 6 + 3 * pulse, int(60 + 80 * pulse), gp.WISP)
            eyes = ((-2, -1), (0, -1), (-2, 1), (0, 1))
            if pulse >= 0.5:
                eyes = ((-2, -2), (0, -2), (-2, 0), (0, 0), (-1, -1))
            for dx, dy in eyes:
                _put(px, size, wx + dx, wy + dy, gp.WISP_L if pulse > 0.8 else gp.WISP)
    for i in range(min(WISPS, len(stones))):
        _k, _a, su, sv = stones[_crc("wisp", i, spec[3][:3]) % len(stones)]
        for back in (3, 2, 1, 0):
            k = t - back * 0.012
            u = su + 1.1 * math.sin(math.tau * (k + i / 3.0))
            v = sv + 0.8 + 0.9 * math.sin(math.tau * (2 * k + i / 5.0))
            x, y = _loc(spec, u, v, 9 + 4 * math.sin(math.tau * (3 * k + i / 2.0)))
            if back:
                _put(px, size, x, y, gp.WISP, 200 - back * 50)
                continue
            _haze(px, size, (x, y), 7, 120, gp.WISP)
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                _put(px, size, x + dx, y + dy, gp.WISP_L if (dx, dy) == (0, 0) or step % 2 else gp.WISP)
    if stones:
        _k, args, u, v = stones[_crc("crow", spec[3][:3]) % len(stones)]
        pose = 1 if 18 <= step < 30 else 2 if 30 <= step < 34 else 0
        _lay(image, gp.crow(pose), _loc(spec, u, v, gp.height(int(args[0])) - 1))
    return image


def fx(spec: tuple, step: int) -> Image.Image:
    """The animated layer of the room ``spec`` (``biome.spec``) at ``step`` of ``LOOP``."""
    return _frame(spec, step % LOOP)
