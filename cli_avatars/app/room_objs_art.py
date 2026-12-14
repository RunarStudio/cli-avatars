"""YOU-ON-MAP.4 art drawn in code, kit palette: the chair, the chest, the bookshelf and the wall painting.

``frame(kind, state, step, straight)`` is one sprite anchored on its tile's centre; ``step_of`` turns the seconds into
a state into its step at ``HZ``: an opening that runs once, then a loop. The chair's cushion gives under the sitter
and dust puffs; the chest's lid swings back on gold that glints; a book slides out of the shelf, opens and its pages
flutter; the painting hangs crooked until it is straightened (``straight``), a small boat bobbing in it all the while.
"""

from __future__ import annotations

import math
from functools import lru_cache

from cli_avatars.app.park_px import (
    AMBER,
    FLAME,
    GLOW,
    IRON,
    IRON_D,
    IRON_L,
    WOOD,
    WOOD_D,
    WOOD_L,
    Pad,
    Sprite,
    mix,
)
from cli_avatars.app.room_objs import CHAIR, CHEST, END, IDLE, PAINTING, PLAY, SHELF, WALK

HZ = 10
OPEN = {CHAIR: 4, CHEST: 5, SHELF: 5, PAINTING: 12}  # steps that run once
LOOP = {CHAIR: 1, CHEST: 8, SHELF: 6, PAINTING: 1}
CLOSE = 5
BOB = 8  # the boat's loop while nobody touches the painting
CUSHION, CUSHION_L, CUSHION_D = (150, 34, 60), (196, 62, 84), (98, 18, 44)
GOLD, GOLD_L, GOLD_D = (232, 178, 64), (255, 238, 160), (150, 98, 30)
PAPER, PAPER_D, LINING = (236, 222, 184), (184, 164, 122), (112, 26, 48)
BOOKS = ((176, 52, 60), (64, 118, 170), (222, 190, 92), (88, 150, 96), (150, 96, 180), (214, 124, 60),
         (70, 80, 150), (190, 70, 110))
SKY, SKY_L, SEA, SEA_L, SAIL, HULL, MOON = (38, 34, 78), (86, 62, 120), (30, 70, 110), (96, 150, 200), \
    (240, 232, 214), (120, 60, 40), (255, 236, 170)


def step_of(kind: str, state: str, seconds: float) -> int:
    """The art step ``seconds`` into ``state``."""
    n = int(max(0.0, seconds) * HZ)
    if state == PLAY:
        return n if n < OPEN[kind] else OPEN[kind] + (n - OPEN[kind]) % LOOP[kind]
    if state == END:
        return min(n, CLOSE - 1)
    return n % BOB if kind == PAINTING else 0


@lru_cache(maxsize=256)
def frame(kind: str, state: str, step: int, straight: bool = False) -> Sprite:
    state = IDLE if state == WALK else state
    return {CHAIR: _chair, CHEST: _chest, SHELF: _shelf, PAINTING: _painting}[kind](state, step, straight)


def _chair(state: str, step: int, _straight: bool) -> Sprite:
    """A high-backed wooden chair with a crimson cushion, facing the room's front-left."""
    p = Pad(34, 44, 17, 33)
    p.shadow(11, 4)
    r = 0.3
    for u, v in ((-r, -r), (r, -r), (-r, r), (r, r)):
        p.box(u - 0.05, v - 0.05, u + 0.05, v + 0.05, 0, 8, WOOD_L, WOOD, WOOD_D)
    p.box(-r - 0.05, -r - 0.05, r + 0.05, -r + 0.06, 8, 25, WOOD_L, WOOD, WOOD_D)
    for u in (-0.17, 0.0, 0.17):
        a, b = p.iso(u, -r + 0.06, 11), p.iso(u, -r + 0.06, 22)
        p.line([a, b], WOOD_D)
    for u in (-r - 0.02, r + 0.02):
        x, y = p.iso(u, -r, 26)
        p.rect(round(x) - 1, round(y) - 1, round(x), round(y), GOLD)
        p.dot(x - 1, y - 1, GOLD_L)
    p.box(-r - 0.05, -r + 0.06, r + 0.05, r + 0.05, 8, 10, WOOD_L, WOOD, WOOD_D)
    sat = state == PLAY
    squash = 1 if sat and step < 2 else 0
    top = 12 - (1 if sat else 0) - squash
    p.box(-r + 0.02, -r + 0.1, r - 0.02, r - 0.02, 10, top, CUSHION_L if not sat else CUSHION, CUSHION, CUSHION_D)
    x, y = p.iso(0, 0.04, top)
    if not sat:
        p.dot(x, y, GOLD)
    if sat and step < 4:
        for i, (dx, dy) in enumerate(((-11, 2), (11, 1), (-8, 5), (9, 5))):
            k = step + (i % 2)
            p.dot(17 + dx - (k if dx < 0 else -k), 31 + dy - k, (200, 190, 210, 170 - 34 * step))
    return p.done()


def _chest(state: str, step: int, _straight: bool) -> Sprite:
    """An iron-bound chest; in use its lid swings back on a glinting heap of gold."""
    p = Pad(44, 50, 22, 38)
    p.shadow(15, 5)
    u, v, h = 0.4, 0.27, 9
    opened = {IDLE: 0.0, PLAY: min(1.0, (step + 1) / OPEN[CHEST]), END: max(0.0, 1.0 - (step + 1) / CLOSE)}[state]
    p.box(-u, -v, u, v, 0, h, WOOD_D, WOOD, mix(WOOD, WOOD_D, 0.45))
    for band in (-0.26, 0.26):
        p.line([p.iso(band, v, 0), p.iso(band, v, h)], IRON_L)
    p.line([p.iso(u, -v, h // 2), p.iso(u, v, h // 2)], IRON)
    p.line([p.iso(-u, v, 0), p.iso(u, v, 0), p.iso(u, -v, 0)], IRON_D)
    lx, ly = p.iso(0, v, h - 2)
    p.rect(round(lx) - 1, round(ly) - 1, round(lx) + 1, round(ly) + 2, GOLD)
    p.dot(lx, ly + 1, IRON_D)
    if opened <= 0.0:
        p.box(-u, -v, u, v, h, h + 5, WOOD_L, WOOD, mix(WOOD, WOOD_D, 0.3))
        for band in (-0.26, 0.26):
            p.line([p.iso(band, v, h), p.iso(band, v, h + 5), p.iso(band, -v, h + 5)], IRON_L)
        p.line([p.iso(-u, v, h + 5), p.iso(u, v, h + 5), p.iso(u, -v, h + 5)], mix(WOOD_L, FLAME, 0.25))
        return p.done()
    ang = opened * math.radians(108)
    far_v, far_z = -v + 2 * v * math.cos(ang), h + 2 * v * 16 * math.sin(ang)
    p.poly([p.iso(-u, v, h), p.iso(u, v, h), p.iso(u, -v, h), p.iso(-u, -v, h)], (24, 14, 12))
    lit = min(1.0, opened * 1.4)
    p.poly([p.iso(-u + 0.06, v - 0.05, h - 1), p.iso(u - 0.06, v - 0.05, h - 1), p.iso(u - 0.06, -v + 0.05, h - 1),
            p.iso(-u + 0.06, -v + 0.05, h - 1)], mix((60, 36, 20), GOLD_D, lit))
    cx, cy = p.iso(0, 0, h + 1)
    p.ellipse(cx, cy, 9 * lit, 3.4 * lit, GOLD)
    p.ellipse(cx - 1, cy - 1, 6 * lit, 2 * lit, mix(GOLD, GOLD_L, 0.5))
    for i, (dx, dy) in enumerate(((-6, 0), (4, -1), (0, 1), (7, 1), (-3, -2))):
        if lit >= 0.8:
            p.dot(cx + dx, cy + dy, GOLD_L if (step + i) % 3 else FLAME)
    lid = [p.iso(-u, -v, h), p.iso(u, -v, h), p.iso(u, far_v, far_z), p.iso(-u, far_v, far_z)]
    p.poly(lid, LINING if ang > math.radians(35) else WOOD_L)
    p.line([lid[2], lid[3]], WOOD_L)
    p.line([lid[1], lid[2]], WOOD_D)
    for band in (-0.26, 0.26):
        p.line([p.iso(band, -v, h), p.iso(band, far_v, far_z)], IRON_L if ang <= math.radians(35) else GOLD_D)
    sprite = p.done()
    if state == PLAY and step >= OPEN[CHEST] - 1:
        _chest_light(sprite.image, cx, cy, (step - OPEN[CHEST]) % LOOP[CHEST])
    return sprite


def _chest_light(image, cx: float, cy: float, k: int) -> None:
    """Over the open chest: a warm haze, a four-point glint that jumps from coin to coin, motes rising."""
    px = image.load()
    for y in range(max(0, int(cy) - 16), min(image.height, int(cy) + 4)):
        for x in range(max(0, int(cx) - 14), min(image.width, int(cx) + 15)):
            d = math.hypot((x - cx) / 14.0, (y - cy + 5) / 11.0)
            if d < 1.0 and px[x, y][3] == 0:
                px[x, y] = (255, 214, 120, int(70 * (1.0 - d) ** 1.5 * (0.8 + 0.2 * math.sin(k * math.pi / 4))))
    gx, gy = ((-6, -1), (-6, -1), (5, -2), (5, -2), (0, 0), (0, 0), (8, 1), (8, 1))[k]
    size = (1, 3, 1, 3, 1, 3, 1, 2)[k]
    for i in range(-size, size + 1):
        for x, y in ((cx + gx + i, cy + gy), (cx + gx, cy + gy + i)):
            if 0 <= int(x) < image.width and 0 <= int(y) < image.height:
                px[int(x), int(y)] = (*(FLAME if abs(i) < 2 else GOLD_L), 255)
    for i in range(3):
        t = ((k + i * 3) % LOOP[CHEST]) / LOOP[CHEST]
        x, y = int(cx - 7 + i * 7 + 2 * math.sin(t * 6 + i)), int(cy - 4 - 14 * t)
        if 0 <= x < image.width and 0 <= y < image.height:
            px[x, y] = (*GOLD_L, int(255 * (1.0 - t)))


def _shelf(state: str, step: int, _straight: bool) -> Sprite:
    """A tall bookcase flush to the left wall; in use one book slides out, opens and its pages flutter."""
    p = Pad(56, 60, 22, 46)
    u0, u1, v, top = -0.5, -0.12, 0.46, 34
    p.box(u0, -v, u1, v, 0, top, WOOD_L, WOOD_D, (30, 18, 12))
    p.line([p.iso(u1, v, top), p.iso(u1, -v, top)], mix(WOOD_L, FLAME, 0.2))
    out = {IDLE: 0.0, PLAY: min(1.0, (step + 1) / 3), END: max(0.0, 1.0 - (step + 1) / 3)}[state]
    pulled = (1, 3)  # row, book
    for row in range(3):
        z0 = 3 + row * 10
        p.line([p.iso(u1, v, z0 - 1), p.iso(u1, -v, z0 - 1)], WOOD)
        at = v - 0.07
        for i in range(8):
            colour = BOOKS[(i * 3 + row * 5) % len(BOOKS)]
            tall = 7 - ((i + row) % 3 == 0) - ((i * 7 + row) % 5 == 0)
            lean = 1 if (i + row * 2) % 7 == 6 else 0
            x, y = p.iso(u1, at, z0)
            if (row, i) == pulled and out > 0.0:
                at -= 0.105
                continue
            p.line([(x, y), (x + lean, y - tall)], colour, 2)
            p.dot(x + lean, y - tall + 2, mix(colour, FLAME, 0.55))
            at -= 0.105
    p.line([p.iso(u1, v, 0), p.iso(u1, v, top)], WOOD)
    p.line([p.iso(u1, -v, 0), p.iso(u1, -v, top)], WOOD_D)
    sprite = p.done()
    if out > 0.0:
        _book(sprite.image, p, out, step if state == PLAY else 0, state == PLAY and step >= 3)
    return sprite


def _book(image, p: Pad, out: float, step: int, opened: bool) -> None:
    """The pulled book on its way to the reader's hands, then open: two pages, one turning, letters drifting up."""
    from PIL import ImageDraw

    d = ImageDraw.Draw(image)
    sx, sy = p.iso(-0.12, 0.46 - 0.07 - 3 * 0.105, 13)
    hx, hy = p.iso(0.62, 0.1, 15)
    x, y = sx + (hx - sx) * out, sy + (hy - sy) * out - 4 * math.sin(out * math.pi)
    cover = BOOKS[(3 * 3 + 5) % len(BOOKS)]
    if not opened:
        d.rectangle((round(x) - 1, round(y) - 7, round(x) + 1, round(y)), fill=(*cover, 255), outline=(12, 8, 18, 255))
        return
    x, y = round(x), round(y) + (1 if step % 6 in (1, 2) else 0)
    d.polygon([(x - 8, y - 4), (x, y - 2), (x + 8, y - 4), (x + 8, y + 2), (x, y + 4), (x - 8, y + 2)],
              fill=(*cover, 255), outline=(12, 8, 18, 255))
    d.polygon([(x - 7, y - 4), (x, y - 2), (x, y + 2), (x - 7, y)], fill=(*PAPER, 255))
    d.polygon([(x + 7, y - 4), (x, y - 2), (x, y + 2), (x + 7, y)], fill=(*PAPER_D, 255))
    for row in (-2, 0):
        d.line([(x - 6, y + row), (x - 2, y + row + 1)], fill=(120, 100, 80, 255))
    k = (step - OPEN[SHELF]) % LOOP[SHELF] if step >= OPEN[SHELF] else 0
    turn = math.pi * k / (LOOP[SHELF] - 1)
    tip = (x + round(7 * math.cos(turn)), y - 4 - round(5 * math.sin(turn)))
    d.polygon([(x, y - 2), tip, (tip[0], tip[1] + 4), (x, y + 2)], fill=(250, 244, 224, 255),
              outline=(150, 130, 100, 255))
    for i in range(3):
        t = ((k + i * 2) % LOOP[SHELF]) / LOOP[SHELF]
        gx, gy = x - 5 + i * 5 + round(2 * math.sin(t * 5 + i)), y - 8 - round(12 * t)
        if 0 <= gx < image.width and 0 <= gy < image.height:
            image.putpixel((gx, gy), (*(GLOW if i % 2 else (190, 160, 255)), int(255 * (1.0 - t))))


def _painting(state: str, step: int, straight: bool) -> Sprite:
    """A gilt-framed seascape on the back wall: a boat under a moon. It hangs crooked; a hand sets it true."""
    from PIL import Image

    w, h = 15, 12
    art = Image.new("RGBA", (w + 4, h + 4), (0, 0, 0, 0))
    a = Pad(w + 4, h + 4, 0, 0)
    a.image = art
    from PIL import ImageDraw

    a.draw = ImageDraw.Draw(art)
    a.rect(0, 0, w + 3, h + 3, GOLD_D)
    a.rect(1, 1, w + 2, h + 2, GOLD)
    a.line([(1, 1), (w + 2, 1)], GOLD_L)
    a.rect(2, 2, w + 1, h + 1, SKY)
    a.rect(2, 6, w + 1, 7, SKY_L)
    a.rect(2, 8, w + 1, h + 1, SEA)
    bob = step % BOB
    wave = bob // 2 % 2
    for x in range(2, w + 2):
        if (x + wave) % 4 < 2:
            a.dot(x, 8 + (x // 2 + wave) % 2 * 2, SEA_L)
    a.rect(w - 3, 3, w - 2, 4, MOON)
    a.dot(w - 3, 9 + wave, MOON)
    bx, by = 4 + (bob // 4), 8 - (1 if bob in (1, 2, 5, 6) else 0)
    a.rect(bx, by, bx + 4, by, HULL)
    a.line([(bx + 2, by - 4), (bx + 2, by - 1)], HULL)
    a.poly([(bx + 3, by - 4), (bx + 5, by - 1), (bx + 3, by - 1)], SAIL)
    crooked = -9.0
    if state == PLAY:
        t = min(1.0, (step + 1) / OPEN[PAINTING])
        angle = crooked * (1.0 - t) * math.cos(t * math.pi * 2.5) if t < 1.0 else 0.0
    else:
        angle = 0.0 if straight or state == END else crooked
    if angle:
        art = art.rotate(angle, resample=Image.NEAREST, expand=True)
    # on the wall plane: one pixel down for every two across
    sheared = Image.new("RGBA", (art.width, art.height + art.width // 2 + 1), (0, 0, 0, 0))
    for x in range(art.width):
        sheared.alpha_composite(art.crop((x, 0, x + 1, art.height)), (x, x // 2))
    p = Pad(40, 54, 20, 46)
    left = 20 - sheared.width // 2
    topy = 4 - (sheared.height - (h + 4 + (w + 4) // 2 + 1)) // 2
    p.image.alpha_composite(sheared, (left, max(0, topy)))
    nx, ny = 20, 3
    p.dot(nx, ny, IRON_L)
    p.dot(nx, ny + 1, IRON)
    sprite = p.done()
    if state == PLAY and OPEN[PAINTING] - 2 <= step:
        for dx, dy in ((-9, 2), (10, 12), (-6, 20)):
            p.dot(20 + dx, 8 + dy, FLAME)
            p.dot(20 + dx + 1, 8 + dy, AMBER)
    return sprite


def kinds() -> tuple[str, ...]:
    return (CHAIR, CHEST, SHELF, PAINTING)
