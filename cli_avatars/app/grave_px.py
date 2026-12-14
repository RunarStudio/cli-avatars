"""DUNGEON-MAP.7 cementerio pieces drawn in code on the kit's 16x8 grid at 1x. No Tk.

Original designs in the kit's palette (night stone, iron, dark wood) with pale moonlit stone, grave earth and moss:
six headstones, a grave mound, a flat slab and an open grave, a dead tree, an iron lantern post, a crooked fence,
the crypt's door for the back wall, a mourning angel on a plinth, candles and a crow.
"""

from __future__ import annotations

from functools import lru_cache

from PIL import Image, ImageDraw

from cli_avatars.app.park_px import (
    AMBER,
    FLAME,
    GLOW,
    IRON,
    IRON_D,
    IRON_L,
    MOSS,
    MOSS_L,
    STONE,
    STONE_D,
    STONE_L,
    WOOD,
    WOOD_L,
    Pad,
    Sprite,
    mix,
)

BONE_D, BONE, BONE_L, BONE_H = (66, 62, 94), (108, 104, 138), (158, 154, 188), (208, 206, 230)
EARTH_D, EARTH, EARTH_L = (26, 20, 30), (50, 38, 44), (78, 60, 58)
BARK_D, BARK, BARK_L = (22, 15, 26), (50, 36, 50), (118, 108, 142)
VOID = (9, 6, 13)
WISP, WISP_L = (120, 232, 200), (214, 255, 240)
WAX = (226, 214, 190)
CROW, CROW_L = (16, 14, 26), (58, 60, 92)
RAIL = mix(IRON, IRON_L, 0.38)
T = 0.07  # half a headstone's thickness, in tiles
# shape -> half width in tiles, height in px, outline as (a, k): a across -1..1, k up 0..1
_SHAPES = (
    (0.36, 17, ((-1, 0), (-1, 0.68), (-0.72, 0.9), (-0.3, 1), (0.3, 1), (0.72, 0.9), (1, 0.68), (1, 0))),
    (0.34, 21, ((-0.26, 0), (-0.26, 0.5), (-1, 0.5), (-1, 0.74), (-0.26, 0.74), (-0.26, 1), (0.26, 1), (0.26, 0.74),
                (1, 0.74), (1, 0.5), (0.26, 0.5), (0.26, 0))),
    (0.22, 27, ((-1, 0), (-1, 0.12), (-0.7, 0.12), (-0.5, 0.86), (0, 1), (0.5, 0.86), (0.7, 0.12), (1, 0.12), (1, 0))),
    (0.36, 11, ((-1, 0), (-1, 0.7), (-0.6, 1), (-0.3, 0.62), (0.1, 0.9), (0.45, 0.5), (1, 0.66), (1, 0))),
    (0.32, 20, ((-1, 0), (-1, 0.62), (-0.55, 0.8), (0, 1), (0.55, 0.8), (1, 0.62), (1, 0))),
    (0.46, 12, ((-1, 0), (-1, 0.7), (-0.8, 1), (-0.12, 1), (0, 0.8), (0.12, 1), (0.8, 1), (1, 0.7), (1, 0))),
)
LAMP = (10, -27)  # the lantern's flame from its post's foot
FLAMES = ((-4, -8), (0, -6), (4, -7))  # the candles' wicks from their anchor
WINDOW = (0.92, 17)  # the crypt door's grille: u from the piece's tile, px up
_TREE = (  # (x0, y0, x1, y1, width) from the foot
    (0, 0, -2, -16, 8), (-2, -16, -1, -31, 6), (-1, -31, -13, -47, 4), (-13, -47, -24, -53, 2), (-24, -53, -33, -50, 1),
    (-13, -47, -15, -61, 2), (-15, -61, -22, -70, 1), (-15, -61, -11, -69, 1), (-24, -53, -28, -62, 1),
    (-1, -31, 8, -49, 4), (8, -49, 20, -58, 2), (20, -58, 31, -56, 1), (8, -49, 6, -66, 2), (6, -66, 12, -77, 1),
    (6, -66, 1, -74, 1), (20, -58, 25, -70, 1), (-1, -22, 13, -31, 2), (13, -31, 24, -29, 1), (13, -31, 17, -40, 1),
    (-2, -12, -12, -22, 2), (-12, -22, -20, -21, 1),
)


def height(shape: int) -> int:
    return _SHAPES[shape][1]


@lru_cache(maxsize=None)
def stone(shape: int, lean: int) -> Sprite:
    """A headstone facing the front, leaning left (-1) or right (1); moss at its foot, a few carved lines."""
    half, tall, edge = _SHAPES[shape]
    p = Pad(40, 40, 20, 32)
    p.shadow(half * 16 + 3, 3, 2)

    def at(a: float, k: float, v: float = T) -> tuple[float, float]:
        return p.iso(a * half + lean * k * tall * 0.012, v, k * tall)

    p.poly([at(a, k, -T) for a, k in edge], BONE_D)
    p.poly([at(a, k) for a, k in edge], BONE)
    for (a, k), (b, m) in zip(edge, edge[1:], strict=False):
        if b > a or (m > k and a < 0):  # the edges the moon reaches
            p.line([at(a, k), at(b, m)], BONE_L if m >= k else BONE)
    top = max(edge, key=lambda e: (e[1], -e[0]))
    p.dot(*at(top[0], top[1]), BONE_H)
    if shape in (0, 4, 5):
        for k, wide in ((0.62, 0.5), (0.48, 0.62), (0.34, 0.4)):
            p.line([at(-wide, k), at(wide * 0.8, k)], BONE_D)
    if shape == 1:
        p.dot(*at(0, 0.62), BONE_H)
    if shape == 2:
        p.line([at(-0.3, 0.3), at(-0.3, 0.7)], BONE_D)
    if shape == 3:
        p.line([at(-0.2, 0.62), at(0.0, 0.2), at(0.3, 0.0)], BONE_D)
        p.box(0.42, 0.2, 0.6, 0.34, 0, 3, BONE_L, BONE, BONE_D)
    for a in (-0.9, -0.6, 0.2, 0.7):
        p.dot(*at(a, 0.04), MOSS_L if a < 0 else MOSS)
        p.dot(*at(a + 0.1, 0.14 if a < 0 else 0.04), MOSS)
    return p.done()


@lru_cache(maxsize=None)
def mound(seed: int = 0) -> Sprite:
    """Turned earth in front of a stone, a tuft or two of grass on it. Flat: no outline."""
    p = Pad(36, 30, 18, 6)
    ring = [(-0.34, 0.14), (0.0, 0.06), (0.34, 0.14), (0.4, 0.7), (0.3, 1.24), (0.0, 1.34), (-0.3, 1.24), (-0.4, 0.7)]
    p.poly([p.iso(u * 1.1, v * 1.04 - 0.02) for u, v in ring], EARTH_D)
    p.poly([p.iso(u, v, 1) for u, v in ring], EARTH)
    p.poly([p.iso(u * 0.7 - 0.06, 0.16 + v * 0.74, 2) for u, v in ring], EARTH_L)
    p.poly([p.iso(u * 0.46 - 0.02, 0.3 + v * 0.6, 2) for u, v in ring], EARTH)
    for n in range(5):
        k = (seed * 7 + n * 13) % 17 / 17.0
        x, y = p.iso(-0.28 + 0.56 * ((n * 5 + seed) % 7) / 6.0, 0.2 + k, 2)
        p.dot(x, y, MOSS_L if n % 2 else MOSS)
        p.dot(x, y - 1, MOSS if n % 2 else EARTH_L)
    return p.done(outline=False)


@lru_cache(maxsize=None)
def ledger(seed: int = 0) -> Sprite:
    """A grave slab set flush in the ground, a cross cut in it, moss at its edges. Flat: no outline."""
    p = Pad(36, 26, 18, 6)
    slab = [(-0.3, 0.1), (0.3, 0.1), (0.3, 1.2), (-0.3, 1.2)]
    p.poly([p.iso(u * 1.12, 0.65 + (v - 0.65) * 1.06) for u, v in slab], EARTH_D)
    p.poly([p.iso(u, v, 1) for u, v in slab], mix(BONE, STONE, 0.45))
    p.line([p.iso(-0.3, 0.1, 1), p.iso(0.3, 0.1, 1)], BONE)
    p.line([p.iso(-0.3, 0.1, 1), p.iso(-0.3, 1.2, 1)], BONE)
    p.line([p.iso(0, 0.3, 1), p.iso(0, 1.0, 1)], BONE_D)
    p.line([p.iso(-0.16, 0.5, 1), p.iso(0.16, 0.5, 1)], BONE_D)
    for n in range(4):
        u, v = (-0.3, 0.3, -0.1, 0.24)[(n + seed) % 4], (0.2, 0.9, 1.2, 0.4)[(n + seed) % 4]
        p.dot(*p.iso(u, v, 1), MOSS_L)
        p.dot(*p.iso(u + 0.05, v + 0.05, 1), MOSS)
    if seed % 2:
        p.line([p.iso(0.3, 0.7, 1), p.iso(0.1, 0.84, 1), p.iso(0.02, 1.2, 1)], EARTH_D)
    return p.done(outline=False)


@lru_cache(maxsize=None)
def pit() -> Sprite:
    """An open grave: the hole, the earth thrown beside it, a spade and a plain wooden cross at its head."""
    p = Pad(52, 46, 24, 24)
    hole = [(-0.34, 0.14), (0.34, 0.14), (0.34, 1.3), (-0.34, 1.3)]
    p.poly([p.iso(u * 1.16, 0.72 + (v - 0.72) * 1.08) for u, v in hole], EARTH_L)
    cut = Image.new("L", p.image.size, 0)
    ImageDraw.Draw(cut).polygon([tuple(round(k) for k in p.iso(u, v)) for u, v in hole], fill=255)
    walls = Pad(*p.image.size, p.ax, p.ay)
    walls.rect(0, 0, *p.image.size, VOID)
    walls.poly([p.iso(-0.34, 0.14), p.iso(0.34, 0.14), p.iso(0.34, 0.14, -6), p.iso(-0.34, 0.14, -6)], EARTH)
    walls.poly([p.iso(-0.34, 0.14), p.iso(-0.34, 1.3), p.iso(-0.34, 1.3, -6), p.iso(-0.34, 0.14, -6)], EARTH_D)
    p.image.paste(walls.image, (0, 0), cut)
    for u, v, r, tone in ((0.62, 0.5, 7, EARTH), (0.66, 0.9, 6, EARTH), (0.6, 0.66, 5, EARTH_L), (0.72, 0.8, 3, EARTH)):
        x, y = p.iso(u, v, r * 0.5)
        p.ellipse(x, y, r, r * 0.62, tone)
    x, y = p.iso(0.62, 0.62, 6)
    p.line([(x, y), (x + 5, y - 15)], WOOD_L, 1)
    p.line([(x + 3, y - 16), (x + 7, y - 15)], WOOD)
    p.poly([(x - 2, y - 1), (x + 2, y), (x + 1, y + 4), (x - 2, y + 3)], IRON_L)
    for a, b in (((0, -T, 0), (0, -T, 15)), ((-0.24, -T, 10), (0.24, -T, 10))):
        p.line([p.iso(*a), p.iso(*b)], WOOD, 2)
    p.line([p.iso(-0.04, -T, 1), p.iso(-0.04, -T, 15)], WOOD_L)
    return p.done()


@lru_cache(maxsize=None)
def tree() -> Sprite:
    """A dead tree: a twisted trunk, bare branches clawing up, the moon on its left side."""
    p = Pad(80, 96, 40, 88)
    p.shadow(15, 5, 3)
    for dx, dy in ((-9, 2), (8, 3), (-3, 4), (4, -1)):
        p.poly([(p.ax + dx * 0.3, p.ay - 5), (p.ax + dx, p.ay + dy), (p.ax + dx * 0.4 + 3, p.ay - 1)], BARK)
    for x0, y0, x1, y1, wide in _TREE:
        p.line([(p.ax + x0, p.ay + y0), (p.ax + x1, p.ay + y1)], BARK_D if wide == 1 else BARK, wide)
    for x0, y0, x1, y1, wide in _TREE:
        if wide >= 2:
            off = -(wide // 2)
            lit = BARK_L if wide > 2 else mix(BARK, BARK_L, 0.5)
            p.line([(p.ax + x0 + off, p.ay + y0), (p.ax + x1 + off, p.ay + y1)], lit)
    for x0, y0, x1, y1, wide in _TREE:
        if wide >= 6:
            p.line([(p.ax + x0 + 2, p.ay + y0), (p.ax + x1 + 2, p.ay + y1)], BARK_D, 2)
    p.ellipse(p.ax - 1, p.ay - 20, 2, 3, VOID)
    for dx, dy in ((-3, -9), (1, -27), (-2, -3)):
        p.dot(p.ax + dx, p.ay + dy, BARK_D)
    return p.done()


@lru_cache(maxsize=None)
def lantern() -> Sprite:
    """An iron post with a hook and a hanging lantern; the flame itself is the layer's."""
    p = Pad(30, 48, 9, 43)
    p.shadow(6, 2.5, 1)
    p.box(-0.13, -0.13, 0.13, 0.13, 0, 3, STONE_L, STONE, STONE_D)
    x, y = p.ax, p.ay
    p.line([(x, y - 3), (x, y - 35)], IRON, 2)
    p.line([(x - 1, y - 4), (x - 1, y - 35)], IRON_L)
    p.line([(x, y - 35), (x + 3, y - 39), (x + 8, y - 39), (x + 10, y - 36), (x + 10, y - 33)], IRON_L)
    p.dot(x, y - 37, IRON_L)
    lx, ly = x + LAMP[0], y + LAMP[1]
    p.rect(lx - 3, ly - 5, lx + 3, ly - 4, IRON)
    p.rect(lx - 2, ly - 3, lx + 2, ly + 3, AMBER)
    p.rect(lx - 1, ly - 2, lx + 1, ly + 2, GLOW)
    p.dot(lx, ly, FLAME)
    for dx in (-3, 3):
        p.line([(lx + dx, ly - 3), (lx + dx, ly + 3)], IRON_D)
    p.rect(lx - 3, ly + 4, lx + 3, ly + 4, IRON)
    return p.done()


@lru_cache(maxsize=None)
def fence(axis: str, bent: int) -> Sprite:
    """A tile of spiked iron fence along ``axis``: straight (0), leaning (1), broken (2) or half fallen (3)."""
    p = Pad(40, 34, 20, 24)
    lean = {0: 0.0, 1: 0.1, 2: 0.0, 3: -0.12}[bent]

    def at(a: float, z: float) -> tuple[float, float]:
        return p.iso(a + lean * z / 12.0, 0, z)

    pickets = [(-0.4, 12), (-0.2, 13), (0.0, 12), (0.2, 13), (0.4, 12)]
    if bent == 2:
        pickets = [(-0.4, 12), (-0.2, 7), (0.4, 12)]
        p.line([p.iso(0.0, 0.2, 0), p.iso(0.3, 0.34, 0)], IRON)
    if bent == 3:
        pickets = [(-0.4, 11), (-0.2, 12), (0.0, 10), (0.4, 9)]
    ends = (-0.5, 0.5) if bent != 2 else (-0.5, -0.1)
    for z in (3, 9):
        sag = 1 if bent in (1, 3) and z == 9 else 0
        a, b = at(ends[0], z), at(ends[1], z - sag)
        p.line([(a[0], a[1] + 1), (b[0], b[1] + 1)], IRON_D)
        p.line([a, b], RAIL)
    for a, tall in pickets:
        foot, tip = at(a, 0), at(a, tall)
        p.line([(foot[0] + 1, foot[1]), (tip[0] + 1, tip[1] + 1)], IRON_D)
        p.line([foot, tip], RAIL)
        p.dot(tip[0], tip[1] - 1, IRON_L)
    foot, tip = at(-0.5, 0), at(-0.5, 15)
    p.line([foot, tip], IRON, 2)
    p.line([(foot[0] - 1, foot[1]), (tip[0] - 1, tip[1])], IRON_L)
    p.ellipse(tip[0], tip[1] - 1, 1.5, 1.5, IRON_L)
    out = p.done(outline=False)
    if axis == "v":
        image = out.image.transpose(Image.FLIP_LEFT_RIGHT)
        return Sprite(image, image.width - 1 - out.ax, out.ay)
    return out


@lru_cache(maxsize=None)
def crypt() -> Sprite:
    """The crypt's front, two tiles of the back wall: columns, a gable, an iron door with a small grille."""
    p = Pad(72, 86, 26, 58)
    v0, v1, tall, peak = 0.34, 1.0, 33, 46
    p.box(-0.08, v0, 2.08, v1 + 0.24, 0, 3, BONE_L, BONE, BONE_D)
    p.box(0, v0, 2, v1, 3, tall, STONE_L, STONE, STONE_D)
    p.poly([p.iso(1, v1, peak), p.iso(2.1, v1, tall), p.iso(2.1, v0, tall), p.iso(1, v0, peak)], STONE_D)
    p.poly([p.iso(-0.1, v1, tall), p.iso(1, v1, peak), p.iso(1, v0, peak), p.iso(-0.1, v0, tall)], STONE_L)
    p.poly([p.iso(-0.1, v1, tall), p.iso(2.1, v1, tall), p.iso(1, v1, peak)], mix(STONE, BONE, 0.5))
    p.line([p.iso(-0.1, v1, tall), p.iso(1, v1, peak), p.iso(2.1, v1, tall)], BONE_L)
    p.line([p.iso(-0.1, v1, tall), p.iso(2.1, v1, tall)], BONE)
    for a, b in ((0.08, 0.36), (1.64, 1.92)):
        p.poly([p.iso(a, v1, 3), p.iso(b, v1, 3), p.iso(b, v1, tall - 1), p.iso(a, v1, tall - 1)], BONE)
        p.line([p.iso(a, v1, 3), p.iso(a, v1, tall - 1)], BONE_L)
        p.line([p.iso(a - 0.04, v1, tall - 3), p.iso(b + 0.04, v1, tall - 3)], BONE_L)
        p.line([p.iso(a - 0.04, v1, 5), p.iso(b + 0.04, v1, 5)], BONE_D)
    arch = [(0.52, 3), (0.52, 20), (0.7, 25), (1.0, 28), (1.3, 25), (1.48, 20), (1.48, 3)]
    p.poly([p.iso(u, v1, z) for u, z in arch], VOID)
    door = [(0.6, 3), (0.6, 19), (0.76, 23), (1.0, 25), (1.24, 23), (1.4, 19), (1.4, 3)]
    p.poly([p.iso(u, v1, z) for u, z in door], IRON_D)
    p.line([p.iso(1.0, v1, 3), p.iso(1.0, v1, 25)], VOID)
    for z in (7, 13):
        p.line([p.iso(0.62, v1, z), p.iso(1.38, v1, z)], IRON)
    for u in (0.68, 1.32):
        p.dot(*p.iso(u, v1, 7), IRON_L)
        p.dot(*p.iso(u, v1, 13), IRON_L)
    x, y = p.iso(WINDOW[0], v1, WINDOW[1])
    p.rect(round(x) - 2, round(y) - 2, round(x) + 1, round(y) + 1, VOID)
    p.dot(*p.iso(1.1, v1, 11), IRON_L)
    x, y = p.iso(1.0, v1, 37)
    p.rect(round(x) - 1, round(y) - 2, round(x) + 1, round(y), BONE_H)
    p.dot(x, y + 1, BONE_H)
    p.dot(x, y - 1, VOID)
    for u in (0.2, 0.5, 1.5, 1.8, 1.0):
        p.dot(*p.iso(u, v1 + 0.24, 4), MOSS_L)
        p.dot(*p.iso(u + 0.06, v1, 5), MOSS)
    return p.done()


@lru_cache(maxsize=None)
def statue() -> Sprite:
    """A mourning angel on a plinth: bowed hood, folded wings, hands together."""
    p = Pad(40, 56, 20, 46)
    p.shadow(11, 4, 2)
    p.box(-0.34, -0.34, 0.34, 0.34, 0, 3, BONE_L, BONE, BONE_D)
    p.box(-0.27, -0.27, 0.27, 0.27, 3, 11, BONE_L, BONE, BONE_D)
    p.box(-0.32, -0.32, 0.32, 0.32, 11, 13, BONE_H, BONE_L, BONE)
    p.line([p.iso(-0.2, 0.27, 7), p.iso(0.18, 0.27, 7)], BONE_D)
    x, y = p.ax, p.ay - 14
    p.poly([(x - 3, y - 20), (x - 12, y - 27), (x - 14, y - 15), (x - 11, y - 5), (x - 6, y - 2)], BONE)
    p.poly([(x + 3, y - 20), (x + 11, y - 26), (x + 13, y - 14), (x + 10, y - 5), (x + 6, y - 2)], BONE_D)
    for k in range(3):
        p.line([(x - 11 + k * 2, y - 22 + k * 2), (x - 11 + k * 2, y - 7 - k)], BONE_D)
        p.line([(x + 10 - k * 2, y - 21 + k * 2), (x + 10 - k * 2, y - 7 - k)], VOID if k == 0 else BONE)
    p.line([(x - 3, y - 20), (x - 12, y - 27), (x - 14, y - 15)], BONE_H)
    p.poly([(x - 7, y + 1), (x - 5, y - 17), (x + 5, y - 17), (x + 7, y + 1), (x, y + 3)], BONE_L)
    p.poly([(x + 1, y + 3), (x + 2, y - 17), (x + 5, y - 17), (x + 7, y + 1)], BONE)
    for dx in (-3, 3):
        p.line([(x + dx, y - 9), (x + dx - (dx < 0), y + 1)], BONE if dx < 0 else BONE_D)
    p.line([(x - 6, y), (x - 5, y - 16)], BONE_H)
    p.ellipse(x - 1, y - 21, 5, 5, BONE_L)
    p.poly([(x + 1, y - 26), (x + 4, y - 22), (x + 4, y - 17), (x + 1, y - 17)], BONE)
    p.ellipse(x - 2, y - 20, 1.6, 1.6, VOID)
    p.line([(x - 5, y - 23), (x - 2, y - 26), (x + 1, y - 26)], BONE_H)
    p.poly([(x - 4, y - 13), (x + 3, y - 13), (x + 2, y - 9), (x - 3, y - 9)], BONE_H)
    p.line([(x - 4, y - 9), (x + 2, y - 9)], BONE)
    for a in (-0.3, -0.1, 0.24):
        p.dot(*p.iso(a, 0.34, 1), MOSS_L)
        p.dot(*p.iso(a + 0.05, 0.27, 4), MOSS)
    return p.done()


@lru_cache(maxsize=None)
def candles() -> Sprite:
    """Three stubs of candle in a pool of wax; the layer lights them."""
    p = Pad(18, 14, 9, 11)
    p.ellipse(p.ax, p.ay, 6, 2, mix(WAX, STONE, 0.6))
    for (dx, dy), tall in zip(FLAMES, (6, 4, 5), strict=True):
        p.rect(p.ax + dx, p.ay + dy + 2, p.ax + dx + 1, p.ay + dy + 1 + tall, WAX)
        p.line([(p.ax + dx + 1, p.ay + dy + 2), (p.ax + dx + 1, p.ay + dy + 1 + tall)], mix(WAX, STONE, 0.4))
    return p.done()


@lru_cache(maxsize=None)
def crow(pose: int) -> Sprite:
    """A crow on a stone: looking left (0), right (1) or down with its wings half out (2)."""
    p = Pad(14, 12, 7, 10)
    x, y = p.ax, p.ay
    p.ellipse(x, y - 3, 3.4, 2.4, CROW)
    p.poly([(x + 2, y - 4), (x + 6, y - 2), (x + 5, y - 1), (x + 2, y - 2)], CROW)
    hx = x - 3 if pose != 1 else x - 1
    p.ellipse(hx, y - 6 + (pose == 2), 1.6, 1.6, CROW)
    beak = (hx - 3, y - 6) if pose == 0 else (hx + 3, y - 6) if pose == 1 else (hx - 2, y - 4)
    p.line([(hx + (-1 if pose != 1 else 1), y - 6 + (pose == 2)), beak], AMBER)
    p.dot(hx + (0 if pose != 1 else 1), y - 7 + (pose == 2), FLAME)
    p.line([(x - 1, y - 4), (x + 3, y - 3)], CROW_L)
    if pose == 2:
        p.poly([(x, y - 5), (x + 3, y - 9), (x + 5, y - 5)], CROW)
        p.line([(x + 1, y - 6), (x + 3, y - 8)], CROW_L)
    p.line([(x - 1, y - 1), (x - 1, y)], IRON_L)
    p.line([(x + 1, y - 1), (x + 1, y)], IRON_L)
    return p.done()
