"""FORJA in chaos, drawn in code: lava over the floor, things on fire, smoke and a red alarm glow. No Tk.

``heat`` runs 1..``HOT`` while something is failing and -``HOT``..-1 while the room cools after it. ``under`` is the
frame's ground: the red glow and the lava that left its channel (a dark crust and nothing molten while cooling);
``over`` adds the flames and smoke of the ``BURNING`` pieces, and steam off the crust.
"""

from __future__ import annotations

import math
from functools import lru_cache

import numpy as np
from PIL import Image

from cli_avatars.app import forge
from cli_avatars.app import forge_px as fp
from cli_avatars.app.forge_geo import SIZE, crc, floor, loc, put, tiles

HOT = 8
REACH = 3.0
WALL = 24
CRUST = (54, 34, 38)
SMOKE = (96, 90, 106)
RED = (255, 48, 28)
# piece -> (u, v, pixels up, flame size) of its fire
BURNING = {"coal": (9.0, 1.3, 7, 1.25), "rack": (1.0, 5.4, 15, 0.8), "bellows": (7.8, 3.4, 12, 1.0),
           "cart": (7.3, 1.4, 11, 1.0), "grind": (7.1, 7.3, 14, 0.8)}
_TONES = np.array([fp.LAVA_D, (202, 70, 32), fp.LAVA, fp.LAVA_L, fp.LAVA_H], np.uint8)


def fires() -> dict[str, tuple[float, float]]:
    """Layer pixel of each burning piece's flame."""
    return {name: loc(u, v, z) for name, (u, v, z, _size) in BURNING.items()}


@lru_cache(maxsize=1)
def _field() -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """How far the spill must grow (0..1) to reach each pixel, the room, and two fixed grains."""
    u, v = tiles()
    u0, v0, u1, v1 = forge.LAVA
    d = np.hypot(np.maximum(0.0, np.maximum(u0 - u, u - u1)), np.maximum(0.0, np.maximum(v0 - v, v - v1)))
    lobes = 0.24 * np.sin(v * 2.3 + 0.7) + 0.12 * np.sin(v * 5.1 + 1.9)
    rng = np.random.default_rng(113)
    grain = np.repeat(rng.random((SIZE[1], SIZE[0] // 2 + 1), np.float32), 2, axis=1)[:, :SIZE[0]]
    room = floor().copy()
    room[:-WALL] |= floor()[WALL:]
    phase = np.repeat(rng.integers(0, 7, (1, SIZE[0] // 5 + 1)).astype(np.float32), 5, axis=1)[:, :SIZE[0]]
    return d / (REACH * (1.0 + lobes)), room, grain, phase


@lru_cache(maxsize=4 * HOT)
def under(step: int, heat: int) -> Image.Image:
    """The glow and the spill at ``step`` of the lava's 16-step run."""
    reach, room, grain, phase = _field()
    f = abs(heat) / HOT
    ys, xs = np.mgrid[0:SIZE[1], 0:SIZE[0]]
    out = np.zeros((SIZE[1], SIZE[0], 4), np.uint8)
    pulse = 0.5 + 0.5 * math.sin(math.tau * step / 8.0)
    glow = room & ((xs + ys) % 2 == 0)
    out[glow] = (*RED, int(f * (40 + 30 * pulse) * (1.0 if heat > 0 else 0.5)))
    edge = f * (1.0 + 0.03 * math.sin(math.tau * step / 16.0))
    if heat < 0:
        crust = floor() & (reach < min(1.0, edge + 0.45))
        out[crust] = (*CRUST, int(235 * min(1.0, f * 3.0)))
        veins = np.abs(np.sin(xs * 0.21 + ys * 0.17 + 1.3) * np.sin(ys * 0.33 - xs * 0.09)) < 0.05
        out[crust & veins] = (*fp.LAVA_D, int(235 * min(1.0, f * 3.0)))
        edge *= 0.55
    spill = floor() & (reach < edge)
    far = np.clip(reach / max(edge, 0.01), 0.0, 1.0)
    wave = np.sin(math.tau * ((xs * 0.5 + ys) / 22.0 - step / 16.0) + phase)
    plates = np.sin(xs * 0.21 + ys * 0.17 + 1.3) * np.sin(ys * 0.33 - xs * 0.09 + math.tau * step / 16.0)
    k = 0.5 * grain + 0.4 * (wave * 0.5 + 0.5) + 0.3 * (1.0 - far) ** 2 - 0.22 * far * (plates > 0.35)
    tone = np.digitize(k, (0.36, 0.7, 0.93)) + 1
    tone[far > 0.86] = 0
    out[spill, :3] = _TONES[tone[spill]]
    out[spill, 3] = 255
    out[spill & (far > 0.95)] = (*CRUST, 255)
    out[spill & (far > 0.8) & (far <= 0.86) & (grain > 0.35)] = (*fp.LAVA_H, 255)
    return Image.fromarray(out, "RGBA")


def flame(px, cx: float, cy: float, t: float, size: float, tag: str) -> None:
    """A fire of five tongues with its base at ``(cx, cy)``; ``t`` is 0..1 through the loop."""
    for i, dx in enumerate((-5, -2, 0, 3, 6)):
        phase = crc(tag, i) % 100 / 100.0
        tall = size * (8 + (i * 5) % 6 + 4.0 * math.sin(math.tau * ((2 + i % 3) * t + phase)))
        wide = size * (2.2 + i % 2)
        for up in range(int(tall) + 1):
            k = up / max(1.0, tall)
            half = wide * (1.0 - k) ** 0.8
            sway = 1.6 * math.sin(math.tau * (4 * t + phase) + up * 0.5) * k
            tone = fp.LAVA_H if k < 0.3 else fp.LAVA_L if k < 0.58 else fp.LAVA if k < 0.85 else (206, 52, 26)
            for ox in range(-int(half), int(half) + 1):
                put(px, cx + dx * size + ox + sway, cy - up, tone)


def smoke(image: Image.Image, cx: float, cy: float, t: float, size: float, tag: str, tone=SMOKE,
          rise: float = 46.0) -> None:
    """Dithered puffs rising from ``(cx, cy)``, widening and thinning, blended over ``image``."""
    veil = Image.new("RGBA", SIZE, (0, 0, 0, 0))
    px = veil.load()
    for i in range(6):
        life = (2 * t + i / 6.0 + crc(tag) % 10 / 10.0) % 1.0
        r = size * (2.0 + 5.0 * life)
        x = cx + 5.0 * life * math.sin(math.tau * (life + i * 0.37)) + 6.0 * life
        y = cy - 12 * size - life * rise
        alpha = int(200 * (1.0 - life) ** 0.7)
        for oy in range(-int(r), int(r) + 1):
            for ox in range(-int(r), int(r) + 1):
                if ox * ox + oy * oy <= r * r and (round(x) + ox + round(y) + oy) % 2 == 0:
                    put(px, x + ox, y + oy, tone, alpha)
    image.alpha_composite(veil)


def over(image: Image.Image, step: int, loop: int, heat: int) -> None:
    """Fire and smoke on the burning pieces; steam off the crust while the room cools."""
    t, f = (step % loop) / loop, abs(heat) / HOT
    for name, (x, y) in fires().items():
        size = BURNING[name][3] * (0.45 + 0.55 * f)
        if heat > 0 or f > 0.5:
            smoke(image, x, y, t, size, name)
        if heat > 0 or f > 0.7:
            flame(image.load(), x, y, t, size, name)
    if heat < 0:
        for i in range(10):
            u = forge.LAVA[2] + 0.3 + (crc("st", i) % 26) / 10.0
            v = forge.LAVA[1] + (crc("sv", i) % 60) / 10.0
            smoke(image, *loc(u, v), t, 0.55, f"s{i}", (196, 204, 226), 30.0)
        return
    px = image.load()
    for i in range(int(40 * f)):
        life = ((1 + i % 2) * t + crc("ce", i) % 100 / 100.0) % 1.0
        u = (crc("cu", i) % 100) / 100.0 * (forge.LAVA[2] + REACH * f * 0.8)
        x, y = loc(u, forge.LAVA[1] - 0.8 + (crc("cv", i) % 80) / 10.0, 3 + life * (26 + i % 4 * 8))
        put(px, x + 3 * math.sin(math.tau * (life + i * 0.1)), y, fp.LAVA_H if life < 0.3 else fp.LAVA_L if life < 0.7
            else fp.LAVA, 255 if life < 0.7 else 170)
