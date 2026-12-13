"""FORJA crew: the eight dwarves, each at its job while the forge is healthy and running for it in chaos. No Tk.

``crew(step, heat)`` is who stands where at ``step`` of ``LOOP``: two smiths at the anvil and a tinker at the bench
(``forge_px.smith``), one pulling the bellows' rope, one hauling ore to the hearth, one quenching a blade, one at
the grindstone and one pushing the ore cart along the back wall. With ``heat`` above 0 they drop it all: one is
stranded on the anvil, one runs with a beard alight, two carry buckets from the tub, one saves an ingot, one waves
at the door, one runs behind the forge and one hops on a scorched boot. ``props`` is the cart, pushed or left.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from functools import lru_cache

from PIL import Image, ImageDraw, ImageOps

from cli_avatars.app import forge
from cli_avatars.app import forge_px as fp
from cli_avatars.app.forge_geo import loc
from cli_avatars.app.park_px import IRON, IRON_L, WATER, WATER_L, WOOD, WOOD_D, WOOD_L, _outline

LOOP = 32
BOX = (40, 32)
FEET = (20, 27)
STRIKE_UP = 10
SKIN = (224, 164, 122)
# hits of the anvil's two smiths and the tinker's, in steps of the 16-step hammer loop
HITS = (2, 10, 6)
LANE = (5.0, 7.2, 1.35)
HAUL = ((8.3, 5.4), (6.1, 5.6))
WRECK = (7.3, 1.4)
_LEGS = (("..LL.LL..", ".KKK.KKK."), (".LL...LL.", "KKK...KKK"), ("...LLL...", "..KKKK..."), ("..LL.....", ".KKK....."))
# pose -> (legs per frame, front hand per frame, back hand per frame), hands from the feet, facing right
_UP = ((7, -15), (8, -16))
_POSES = {
    "walk": ((1, 2), ((7, -5), (5, -5)), ((-5, -5), (-3, -5))),
    "haul": ((1, 2), ((3, -9), (3, -9)), ((-4, -9), (-4, -9))),
    "push": ((1, 2), ((8, -7), (8, -7)), ((6, -6), (6, -6))),
    "pull": ((0, 0, 0), ((8, -14), (8, -10), (8, -6)), ((7, -13), (7, -9), (7, -5))),
    "dip": ((0, 0), ((7, -9), (7, -7)), ((6, -8), (6, -6))),
    "grind": ((0, 0), ((6, -8), (6, -9)), ((5, -8), (5, -9))),
    "panic": ((1, 2), _UP, ((-6, -16), (-7, -15))),
    "wave": ((0, 2), _UP, ((-7, -16), (-6, -13))),
    "bucket": ((1, 2), ((7, -6), (7, -7)), ((5, -6), (5, -7))),
    "lift": ((1, 2), ((7, -15), (7, -15)), ((-6, -15), (-6, -15))),
    "hop": ((3, 3), ((7, -12), (8, -14)), ((-6, -12), (-7, -14))),
}


@dataclass(frozen=True)
class Actor:
    job: str
    who: int
    at: tuple[float, float]
    depth: float
    image: Image.Image
    pos: tuple[int, int]
    ablaze: bool = False
    throw: bool = False


def _item(draw: ImageDraw.ImageDraw, pose: str, f: int, hand: tuple[float, float], state: int) -> None:
    x, y = hand
    if pose == "haul":
        bx, by = FEET[0] - 9, FEET[1] - 13
        draw.rectangle((bx, by, bx + 5, by + 7), fill=(*WOOD, 255))
        draw.line((bx, by, bx + 5, by), fill=(*WOOD_L, 255))
        draw.line((bx, by + 4, bx + 5, by + 4), fill=(*WOOD_D, 255))
        if state:
            draw.rectangle((bx, by - 2, bx + 5, by - 1), fill=(*fp.ORE, 255))
            draw.point((bx + 1, by - 2), fill=(*fp.LAVA_L, 255))
            draw.point((bx + 4, by - 1), fill=(*fp.BRASS_L, 255))
    elif pose == "pull":
        draw.line((x, y - 9, x, y), fill=(*WOOD_L, 255))
    elif pose == "dip":
        tip = (x + 10, y - 13 + 9 * f)
        blade = (IRON_L, fp.LAVA_H)[state]
        draw.line((x, y, x + 5, (y + tip[1]) / 2), fill=(*IRON, 255))
        draw.line((x + 5, (y + tip[1]) / 2, *tip), fill=(*blade, 255), width=2)
    elif pose == "grind":
        draw.line((x - 2, y + 2, x + 5, y - 4), fill=(*IRON_L, 255), width=2)
        draw.point((x - 2, y + 2), fill=(*WOOD_D, 255))
    elif pose == "bucket":
        draw.rectangle((x - 2, y + 1, x + 2, y + 5), fill=(*WOOD, 255))
        draw.line((x - 2, y + 3, x + 2, y + 3), fill=(*IRON_L, 255))
        if state:
            draw.line((x - 2, y + 1, x + 2, y + 1), fill=(*WATER_L, 255))
            draw.point((x, y + 1), fill=(*WATER, 255))
    elif pose == "lift":
        draw.rectangle((x - 14, y - 3, x + 1, y - 1), fill=(*fp.LAVA_L, 255))
        draw.line((x - 14, y - 3, x + 1, y - 3), fill=(*fp.LAVA_H, 255))


@lru_cache(maxsize=512)
def figure(who: int, pose: str, f: int = 0, state: int = 0, flip: bool = False) -> Image.Image:
    """A dwarf in ``pose`` at frame ``f``, facing right (left with ``flip``), feet on ``FEET``."""
    legs, front, back = _POSES[pose]
    f %= len(legs)
    image = Image.new("RGBA", BOX, (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.ellipse((FEET[0] - 7, FEET[1] - 2, FEET[0] + 7, FEET[1] + 2), fill=(7, 4, 11, 115))
    look = fp._look(who)
    bob = int(legs[f] == 2) if pose != "wave" else 2 * f
    left, top = FEET[0] - 4, FEET[1] - len(fp._BODY) + 1
    rows = (*fp._BODY[:11], *_LEGS[legs[f]])
    for row, line in enumerate(rows):
        for col, ch in enumerate(line):
            arm = 7 <= row <= 9 and (col <= 1 or col >= 7)
            if ch != "." and not arm:
                image.putpixel((left + col, top + row - (bob if row < 11 or pose == "wave" else 0)), (*look[ch], 255))
    for (hx, hy), sx in ((back[f], left + 1), (front[f], left + 7)):
        hand = (FEET[0] + hx, FEET[1] + hy - bob)
        draw.line((sx, top + 7 - bob, *hand), fill=(*look["T"], 255), width=2)
        image.putpixel((round(hand[0]), round(hand[1])), (*SKIN, 255))
    _item(draw, pose, f, (FEET[0] + front[f][0], FEET[1] + front[f][1] - bob), state)
    _outline(image)
    return ImageOps.mirror(image) if flip else image


def _stand(job: str, who: int, uv, image: Image.Image, flip: bool, z: float = 0.0, ablaze: bool = False,
           throw: bool = False) -> Actor:
    x, y = loc(*uv, z)
    ax = BOX[0] - 1 - FEET[0] if flip else FEET[0]
    return Actor(job, who, (x, y), uv[0] + uv[1] + (0.05 if z else 0.0), image, (round(x) - ax, round(y) - FEET[1]),
                 ablaze, throw)


def _smith(job: str, who: int, piece: str, hit: int, step: int, flip: bool) -> Actor:
    x, y = (round(k) for k in loc(*forge.PLACES[piece], STRIKE_UP))
    image = fp.smith(who, (step - hit) % fp.STEPS)
    sx = fp.SMITH[0] - 1 - fp.STRIKE[0] if flip else fp.STRIKE[0]
    fx = fp.SMITH[0] - 1 - fp.FEET[0] if flip else fp.FEET[0]
    pos = (x - sx, y - fp.STRIKE[1])
    u, v = forge.PLACES[piece]
    return Actor(job, who, (pos[0] + fx, pos[1] + fp.FEET[1]), u + v + (0.3 if flip else 0.6),
                 ImageOps.mirror(image) if flip else image, pos)


def _tri(p: float) -> float:
    return 1.0 - abs(2.0 * (p % 1.0) - 1.0)


def _lerp(a, b, k: float) -> tuple[float, float]:
    return a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k


def cart_at(step: int) -> tuple[float, bool]:
    """The pusher's ``u`` along ``LANE`` and whether the cart goes out (east, full)."""
    p = (step % LOOP) / LOOP
    return LANE[0] + (LANE[1] - LANE[0]) * _tri(p), p < 0.5


def _work(step: int) -> list[Actor]:
    f = step // 2
    squeeze = (0, 0, 0, 0, 1, 2, 2, 1)[step % 8]
    out = [_smith("smith", 0, "anvil", HITS[0], step, False), _smith("smith-b", 1, "anvil", HITS[1], step, True),
           _smith("tinker", 2, "bench", HITS[2], step, False)]
    bu, bv = forge.PLACES["bellows"]
    out.append(_stand("bellows", 3, (bu + 1.19, bv - 0.94), figure(3, "pull", squeeze, 0, True), True))
    going = step % LOOP < 14
    k = min(1.0, (step % LOOP) / 13.0) if step % LOOP < 18 else 1.0 - (step % LOOP - 18) / 13.0
    idle = 14 <= step % LOOP < 18
    pose = figure(4, "haul", 0 if idle else f, int(going), going or idle)
    out.append(_stand("ore", 4, _lerp(*HAUL, max(0.0, k)), pose, going or idle))
    tu, tv = forge.PLACES["trough"]
    dip = step % 16
    out.append(_stand("quench", 5, (tu + 0.75, tv - 0.4), figure(5, "dip", int(6 <= dip < 14), int(dip < 8), True),
                      True))
    gu, gv = forge.PLACES["grind"]
    out.append(_stand("sharpen", 6, (gu + 0.65, gv - 0.3), figure(6, "grind", f, 0, True), True))
    u, east = cart_at(step)
    out.append(_stand("cart", 7, (u, LANE[2]), figure(7, "push", f, 0, not east), not east))
    return out


def _flee(step: int) -> list[Actor]:
    p, f = (step % LOOP) / LOOP, step
    au, av = forge.PLACES["anvil"]
    out = [_stand("smith", 0, (au, av), figure(0, "wave", f // 2), False, z=9.0)]
    angle = math.tau * p
    west = 0.9 * math.sin(angle) + 0.6 * math.cos(angle) > 0
    out.append(_stand("smith-b", 1, (7.3 + 0.9 * math.cos(angle), 5.6 + 0.6 * math.sin(angle)),
                      figure(1, "panic", f, 0, west), west, ablaze=True))
    back = p >= 0.5
    out.append(_stand("tinker", 2, _lerp((5.3, 2.2), (8.3, 2.2), _tri(p)), figure(2, "panic", f, 0, back), back))
    q = (p + 0.3) % 1.0
    back = q >= 0.5
    out.append(_stand("bellows", 3, _lerp((9.3, 5.4), (9.3, 2.5), _tri(q)), figure(3, "lift", f, 0, back), back))
    out.append(_stand("ore", 4, (5.4, 0.6), figure(4, "wave", (f + 1) // 2, 0, True), True))
    for job, who, shift, lag in (("quench", 5, 0.0, 0.0), ("sharpen", 6, -0.4, 0.5)):
        q = (p + lag) % 1.0
        at = _lerp((8.1 + shift, 6.2), (8.3 + shift, 4.1), _tri(q))
        out.append(_stand(job, who, at, figure(who, "bucket", f, int(q < 0.5), q >= 0.5), q >= 0.5,
                          throw=0.44 <= q < 0.56))
    out.append(_stand("cart", 7, (6.1, 5.9), figure(7, "hop", f // 2, 0, True), True, z=float((0, 2, 3, 1)[step % 4])))
    return out


def crew(step: int, heat: int = 0) -> list[Actor]:
    """The eight dwarves at ``step``: at work, or fleeing while ``heat`` is above 0."""
    return _flee(step) if heat > 0 else _work(step)


def props(step: int, heat: int = 0) -> list[tuple[float, object, tuple[float, float]]]:
    """``(depth, sprite, layer pixel)`` of the ore cart: pushed along its lane, or left where it stood."""
    if heat > 0:
        return [(sum(WRECK), fp.cart(True, 0), loc(*WRECK))]
    u, east = cart_at(step)
    u += 0.95 if east else -0.95
    return [(u + LANE[2], fp.cart(east, step % 4), loc(u, LANE[2]))]
