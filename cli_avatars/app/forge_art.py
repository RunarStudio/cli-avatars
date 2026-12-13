"""FORJA art drawn in code: the still room and its animated layer. No Tk.

``stamp`` paints the still forge into the composed rooms image: the room dims, firelight and lava warm the stone, a
lava channel runs along the left wall under a gutter and the smith hammers, then the forge, anvil and tools in depth
order. ``fx`` is one frame of the layer the desktop lays over it, ``LOOP`` to a loop: flames, lava running, embers
rising, the bellows breathing and the eight dwarves of ``forge_crew`` at their jobs (the anvil's two smiths hit on
each of ``HITS``, with sparks); ``puff`` and ``pop`` are the frame of a bellows puff and a lava pop, -1 when there is
none. With ``heat`` the frame is the room in chaos (``forge_chaos``): pieces and dwarves are laid again in depth
order over the spill.
"""

from __future__ import annotations

import math
from functools import lru_cache

import numpy as np
from PIL import Image, ImageDraw

from cli_avatars.app import forge
from cli_avatars.app import forge_chaos as chaos
from cli_avatars.app import forge_crew as crew
from cli_avatars.app import forge_px as fp
from cli_avatars.app.forge_geo import H_T, SIZE, W_T, X0, Y0, loc
from cli_avatars.app.forge_geo import crc as _hash
from cli_avatars.app.forge_geo import put as _put
from cli_avatars.app.park_px import EMBER, GLOW, STONE_D, mix

STEPS = fp.STEPS
LOOP = crew.LOOP
HOT = chaos.HOT
HITS = {2: "hammer", 10: "hammer-b"}
BURST = 8
BELL_UP = 20
FIRE = (5.6, 3.85, 12)
STRIKE_UP = 10
EMBERS = 16
_ORDER = ("spout", "rack", "coal", "bench", "forge", "anvil", "ingots", "trough", "grind")
# drawn by the layer only: they move
_LIVE = ("bell", "bellows")
_WALL = ("spout", "rack", "bell")
_SPRITES = {"bench": "anvil"}


def box_at(room: dict) -> tuple[int, int, int, int]:
    """World pixel ``(x, y)`` of the layer's top left for ``room``, and its size."""
    x, y = forge.px(*room["origin"])
    return round(x) + X0, round(y) + Y0, *SIZE


def _channel() -> list[tuple[float, float]]:
    u0, v0, u1, v1 = forge.LAVA
    return [loc(u0, v0), loc(u1, v0), loc(u1, v1), loc(u0, v1)]


@lru_cache(maxsize=1)
def _lava_mask() -> np.ndarray:
    mask = Image.new("L", SIZE, 0)
    ImageDraw.Draw(mask).polygon([(round(x), round(y)) for x, y in _channel()], fill=255)
    return np.asarray(mask) > 0


@lru_cache(maxsize=1)
def _room_mask() -> np.ndarray:
    """The floor and the two back walls above it."""
    up = 46
    a, b, c, d = loc(0, H_T), loc(0, 0), loc(W_T, 0), loc(W_T, H_T)
    mask = Image.new("L", SIZE, 0)
    ImageDraw.Draw(mask).polygon([a, (a[0], a[1] - up), (b[0], b[1] - up), (c[0], c[1] - up), c, d], fill=255)
    return np.asarray(mask) > 0


@lru_cache(maxsize=1)
def _light() -> np.ndarray:
    """0..1 per layer pixel: the forge's fire, the lava channel and the bar on the anvil."""
    ys, xs = np.mgrid[0:SIZE[1], 0:SIZE[0]].astype(np.float32)
    lamps = [(loc(*FIRE), 62.0, 0.9), (loc(*forge.PLACES["anvil"], 9), 20.0, 0.35)]
    u = (forge.LAVA[0] + forge.LAVA[2]) / 2.0
    lamps += [(loc(u, v, 2), 30.0, 0.42) for v in np.arange(forge.LAVA[1] + 0.3, forge.LAVA[3], 0.7)]
    out = np.zeros(SIZE[::-1], np.float32)
    for (x, y), r, gain in lamps:
        out += gain * np.exp(-(((xs - x) / r) ** 2 + ((ys - y) / (r * 0.62)) ** 2))
    return np.clip(out, 0.0, 1.0)


@lru_cache(maxsize=1)
def still() -> Image.Image:
    """The pieces and the lava channel on a clear layer."""
    image = Image.new("RGBA", SIZE, (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    u0, v0, u1, v1 = forge.LAVA
    rim = [loc(u0 - 0.12, v0 - 0.12), loc(u1 + 0.12, v0 - 0.12), loc(u1 + 0.12, v1 + 0.12), loc(u0 - 0.12, v1 + 0.12)]
    draw.polygon([(round(x), round(y)) for x, y in rim], fill=(*STONE_D, 255))
    px = image.load()
    ys, xs = np.nonzero(_lava_mask())
    for x, y in zip(xs.tolist(), ys.tolist(), strict=True):
        px[x, y] = (*_lava(x, y, 0), 255)
    for name in _ORDER:
        _lay(image, *_piece(name))
    return image


def _lava(x: int, y: int, step: int) -> tuple[int, int, int]:
    """Molten rock at a layer pixel: dark crust, bright veins that run down the channel through the loop."""
    n = _hash(x // 2, y) % 100 / 100.0
    wave = math.sin(math.tau * ((x * 0.5 + y) / 22.0 - step / STEPS) + (_hash(x // 5, "w") % 7))
    k = 0.55 * n + 0.45 * (wave * 0.5 + 0.5)
    if k > 0.8:
        return fp.LAVA_H
    if k > 0.62:
        return fp.LAVA_L
    return fp.LAVA if k > 0.3 else mix(fp.LAVA_D, fp.LAVA, 0.5)


def stamp(image, layout: dict | None) -> bool:
    """Paint the still Forja into ``image`` (the composed rooms at 1x); False when the layout has none."""
    room = forge.room(layout)
    if room is None:
        return False
    left, top = image.info.get("origin", (0, 0))
    x, y, w, h = box_at(room)
    x, y = x - left, y - top
    a, b = max(0, x), max(0, y)
    c, d = min(image.width, x + w), min(image.height, y + h)
    if a >= c or b >= d:
        return True
    part = np.asarray(image.crop((a, b, c, d))).astype(np.float32)
    cut = (slice(b - y, d - y), slice(a - x, c - x))
    lit = _light()[cut][..., None]
    inside = (_room_mask()[cut] & (part[..., 3] > 0))[..., None]
    rgb = part[..., :3]
    warm = rgb * 0.72 * (1.0 + lit * np.array([1.75, 0.6, -0.4], np.float32)) + lit * np.array([26, 9, 0], np.float32)
    part[..., :3] = np.where(inside, np.clip(warm, 0, 255), rgb)
    image.paste(Image.fromarray(part.astype(np.uint8), "RGBA"), (a, b))
    layer = Image.new("RGBA", image.size, (0, 0, 0, 0))
    layer.paste(still(), (x, y))
    image.alpha_composite(layer)
    return True


def _haze(image: Image.Image, at, radius: float, peak: int, colour) -> None:
    """A dithered warm glow, as the park's lantern halos are drawn."""
    px = image.load()
    cx, cy = at
    for y in range(max(0, int(cy - radius * 0.7)), min(SIZE[1], int(cy + radius * 0.7) + 1)):
        for x in range(max(0, int(cx - radius)), min(SIZE[0], int(cx + radius) + 1)):
            d = ((x - cx) / radius) ** 2 + ((y - cy) / (radius * 0.7)) ** 2
            if d < 1.0 and ((x + y) % 2 == 0 or d < 0.3):
                alpha = int(peak * (1.0 - d) ** 2)
                if alpha > 5:
                    px[x, y] = (*colour, alpha)


def _flames(px, t: float, blow: float) -> None:
    cx, cy = loc(*FIRE)
    for i, dx in enumerate((-10, -5, 0, 5, 10, -2, 7)):
        phase = _hash("fl", i) % 100 / 100.0
        tall = 9 + (i * 5) % 7 + 4.0 * math.sin(math.tau * ((1 + i % 3) * t + phase)) + 9.0 * blow
        wide = 2.6 + (i % 2) + blow
        for up in range(int(tall) + 1):
            k = up / max(1.0, tall)
            half = wide * (1.0 - k) ** 0.8
            sway = 1.4 * math.sin(math.tau * (2 * t + phase) + up * 0.45) * k
            tone = fp.CORE if k < 0.28 else GLOW if k < 0.55 else EMBER if k < 0.82 else (206, 52, 26)
            for ox in range(-int(half), int(half) + 1):
                _put(px, cx + dx + ox + sway, cy - up + abs(dx) * 0.12, tone)


def _embers(px, t: float) -> None:
    fire, u = loc(*FIRE), (forge.LAVA[0] + forge.LAVA[2]) / 2.0
    for i in range(EMBERS):
        phase = _hash("em", i) % 100 / 100.0
        life = ((1 + i % 2) * t + phase) % 1.0
        if life > 0.86:
            continue
        sx, sy = fire if i % 4 else loc(u, forge.LAVA[1] + 0.6 + (_hash("ev", i) % 50) / 10.0)
        drift = (_hash("ed", i) % 9 - 4) * life * 2.2 + 2.5 * math.sin(math.tau * (life + phase))
        x = sx + (_hash("ex", i) % 21 - 10) + drift
        y = sy - 4 - life * (34 + i % 3 * 9)
        _put(px, x, y, GLOW if life < 0.25 else EMBER if life < 0.6 else (190, 60, 30), 255 if life < 0.6 else 170)
        if life < 0.18:
            _put(px, x, y + 1, EMBER, 200)


def _burst(px, at, frame: int, count: int, tag: str, spread: float, rise: float) -> None:
    """Embers thrown up from ``at`` on ``frame`` of ``BURST``, arcing and falling."""
    if not 0 <= frame < BURST:
        return
    for i in range(count):
        vx = (_hash(tag, "x", i) % 200 - 100) / 100.0 * spread
        vy = rise * (0.55 + (_hash(tag, "y", i) % 100) / 220.0)
        x, y = at[0] + vx * (frame + 1), at[1] - vy * (frame + 1) + 0.42 * (frame + 1) ** 2
        tone = fp.LAVA_H if frame < 2 else GLOW if frame < 4 else EMBER if frame < 6 else (190, 60, 30)
        _put(px, x, y, tone)
        if frame < 3:
            _put(px, x - (vx > 0) + (vx <= 0), y + 1, EMBER)


def _sparks(px, at, phase: int, who: int) -> None:
    """A hit: a white star on the anvil, then sparks flying out and dimming over three frames."""
    cx, cy = at
    if phase == 0:
        for dx in range(-1, 2):
            for dy in range(-1, 2):
                _put(px, cx + dx, cy + dy, fp.SPARK)
        for k in range(2, 5):
            for dx, dy in ((k, 0), (-k, 0), (0, -k), (k - 1, -(k - 1)), (-(k - 1), -(k - 1))):
                _put(px, cx + dx, cy + dy, fp.SPARK if k < 4 else GLOW)
    if phase > 3:
        return
    for i in range(12):
        angle = math.radians(-168 + (_hash("sp", who, i) % 157))
        speed = 3.0 + (_hash("sv", who, i) % 30) / 10.0
        r = speed * (phase + 0.6)
        x, y = cx + r * math.cos(angle), cy + r * math.sin(angle) * 0.9 + 0.5 * phase * phase
        _put(px, x, y, (fp.SPARK, fp.SPARK, GLOW, EMBER)[phase] if i % 3 or phase < 2 else EMBER)


def _steam(px, t: float) -> None:
    sx, sy = loc(*forge.PLACES["trough"], 13)
    for i in range(4):
        life = (t + i / 4.0) % 1.0
        x = sx - 1 + 2.5 * math.sin(math.tau * (life + i * 0.3))
        _put(px, x, sy - life * 14, (196, 204, 226), int(150 * (1.0 - life)))


def _piece(name: str, step: int = 0, puff: int = -1, heat: int = 0):
    """A piece's sprite at ``step`` and where its anchor goes."""
    if name == "bellows":
        blowing = 0 <= puff < BURST
        squeeze = (0, 1, 2, 2, 1, 0, 0, 0)[puff] if blowing else 0 if heat > 0 else (0, 0, 0, 0, 1, 2, 2, 1)[step % 8]
        return fp.bellows(squeeze), loc(*forge.PLACES[name])
    if name == "bell":
        return fp.bell((-1, 0, 1, 0)[step % 4] if heat > 0 else 0), loc(*forge.PLACES[name], BELL_UP)
    if name == "grind":
        return fp.grind(0 if heat > 0 else step % 4), loc(*forge.PLACES[name])
    return getattr(fp, _SPRITES.get(name, name))(), loc(*forge.PLACES[name])


def _lay(image: Image.Image, sprite, at) -> None:
    image.alpha_composite(sprite.image, (round(at[0]) - sprite.ax, round(at[1]) - sprite.ay))


def _work_fx(px, image: Image.Image, step: int, t: float) -> None:
    """What the jobs throw off: hammer sparks, the grindstone's spray, steam when the blade goes in."""
    for who, piece in enumerate(("anvil", "anvil", "bench")):
        strike = tuple(round(k) for k in loc(*forge.PLACES[piece], crew.STRIKE_UP))
        phase = (step - crew.HITS[who]) % STEPS
        if phase == 0:
            _haze(image, strike, 10, 90, GLOW)
        _sparks(px, strike, phase, who)
    gx, gy = loc(*forge.PLACES["grind"], 12)
    for i in range(7):
        life = ((step * 3 + i * 5) % 16) / 16.0
        angle = math.radians(20 + (_hash("gr", i) % 50))
        r = 2 + 13 * life
        _put(px, gx + 6 + r * math.cos(angle), gy - 2 + r * math.sin(angle) * 0.8 + 3 * life * life,
             fp.SPARK if life < 0.3 else GLOW if life < 0.65 else EMBER)
    dip = step % STEPS
    if 6 <= dip < 12:
        sx, sy = loc(*forge.PLACES["trough"], 13)
        for i in range(9):
            k = (dip - 6 + i / 9.0) / 6.0
            _put(px, sx + (_hash("q", i) % 11 - 5) * (0.4 + k), sy - 2 - k * 16 - i % 3, (214, 222, 240),
                 int(210 * (1.0 - k * 0.7)))


def _flee_fx(image: Image.Image, actors, step: int, t: float) -> None:
    """A beard alight and its smoke; water thrown from the buckets at the burning bellows."""
    target = chaos.fires()["bellows"]
    for actor in actors:
        x, y = actor.at
        px = image.load()
        if actor.ablaze:
            chaos.flame(px, x, y - 12, t, 0.42, "beard")
            chaos.smoke(image, x - 3, y - 8, t, 0.4, "beard", rise=18.0)
        if actor.throw:
            for i in range(10):
                k = (i + 1) / 10.0
                _put(px, x + (target[0] - x) * k + (_hash("w", i, step) % 3 - 1),
                     y - 10 + (target[1] - y + 10) * k - 9 * math.sin(math.pi * k), fp.SPLASH if i % 2 else fp.SPLASH_L)


@lru_cache(maxsize=3 * LOOP)
def fx(step: int, puff: int = -1, pop: int = -1, heat: int = 0) -> Image.Image:
    """The animated layer at ``step`` of ``LOOP``; ``puff`` and ``pop`` are frames of ``BURST`` or -1; ``heat`` is
    0 in a healthy forge, 1..``HOT`` in chaos and negative while it cools."""
    step %= LOOP
    t = (step % STEPS) / STEPS
    hot = heat > 0
    blowing = 0 <= puff < BURST
    blow = math.sin(math.pi * (puff + 1) / BURST) if blowing else 0.25 * max(0.0, math.sin(math.tau * (t - 0.05)))
    blow = max(blow, abs(heat) / HOT if hot else 0.0)
    image = chaos.under(step % STEPS, heat).copy() if heat else Image.new("RGBA", SIZE, (0, 0, 0, 0))
    px = image.load()
    ys, xs = np.nonzero(_lava_mask())
    for x, y in zip(xs.tolist(), ys.tolist(), strict=True):
        tone = _lava(x, y, step)
        if tone in (fp.LAVA_H, fp.LAVA_L):
            px[x, y] = (*tone, 255)
    actors = crew.crew(step, heat)
    scene = [(-1.0 if name in _WALL else sum(forge.PLACES[name]), "piece", name) for name in (*_ORDER, *_LIVE)]
    scene += [(depth, "prop", (sprite, at)) for depth, sprite, at in crew.props(step, heat)]
    scene += [(actor.depth, "actor", actor) for actor in actors]
    scene.append((FIRE[0] + FIRE[1], "fire", None))
    for _depth, kind, what in sorted(scene, key=lambda item: item[0]):
        if kind == "piece":
            _lay(image, *_piece(what, step, puff, heat))
        elif kind == "prop":
            _lay(image, *what)
        elif kind == "actor":
            image.alpha_composite(what.image, what.pos)
        else:
            if not heat:
                _haze(image, loc(FIRE[0], FIRE[1], 6), 46 + 10 * blow,
                      int(58 + 14 * math.sin(math.tau * t) + 60 * blow), EMBER)
            _flames(image.load(), t, blow)
    px = image.load()
    sx, sy = loc(*forge.PLACES["spout"], 20)
    for drop in range(20):
        if hot or (drop - step * 2) % 6 < 2:
            _put(px, sx + (drop // 3) % 2, sy + drop, fp.LAVA_H)
            if hot:
                _put(px, sx + 2 - (drop + step) % 4, sy + drop, fp.LAVA_L)
    _steam(px, t)
    if hot:
        _flee_fx(image, actors, step, step / LOOP)
        px = image.load()
    else:
        _work_fx(px, image, step, t)
        px = image.load()
    _embers(px, t)
    _burst(px, loc(FIRE[0], FIRE[1], 4), puff, 16, "puff", 2.6, 6.0)
    _burst(px, loc(*forge.POP, 1), pop, 12, "pop", 1.9, 5.0)
    if 0 <= pop < 3:
        cx, cy = loc(*forge.POP)
        for k in range(12):
            angle = math.tau * k / 12
            _put(px, cx + (3 + 2 * pop) * math.cos(angle), cy + (1.5 + pop) * math.sin(angle), fp.LAVA_H)
    if heat:
        chaos.over(image, step, LOOP, heat)
    return image
