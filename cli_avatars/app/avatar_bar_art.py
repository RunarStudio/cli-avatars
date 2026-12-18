"""AVATAR-BAR art, drawn in code at ``PX`` screen px per art pixel: the glass bubble and the round portraits.

The bubble is a stone-and-gold capsule like the map control: dark outline, bevelled gold rim, violet glass dithered
lighter toward its top, a bubble's shine on each end. Folded it is one orb with three small heads and the count;
an amber gem when someone needs you. A portrait is the avatar's own head cut from its sheet, sampled down to art
pixels, in a dark well ringed with its state's colour (gold when lit, a glass glint on clones).
"""

from __future__ import annotations

import numpy as np

from cli_avatars.app.throne_px import BAYER
from status_palette import colour

PX = 2
OUTLINE = (10, 8, 14)
RIM_LIGHT, RIM, RIM_DARK = (214, 172, 92), (150, 112, 58), (86, 62, 34)
GLASS_TOP, GLASS_LOW = np.array((58, 46, 82), np.float32), np.array((20, 16, 30), np.float32)
SHINE = (236, 228, 255)
INK, INK_DARK = (255, 207, 74), (120, 82, 30)
AMBER = (255, 176, 0)
WELL = (14, 11, 20)
GOLD = (255, 222, 120)
CLONE = (150, 236, 255)
DIGITS = {
    "0": ("###", "#.#", "#.#", "#.#", "###"), "1": (".#.", "##.", ".#.", ".#.", "###"),
    "2": ("###", "..#", "###", "#..", "###"), "3": ("###", "..#", ".##", "..#", "###"),
    "4": ("#.#", "#.#", "###", "..#", "..#"), "5": ("###", "#..", "###", "..#", "###"),
    "6": ("###", "#..", "###", "#.#", "###"), "7": ("###", "..#", ".#.", ".#.", ".#."),
    "8": ("###", "#.#", "###", "#.#", "###"), "9": ("###", "#.#", "###", "..#", "###"),
    "+": ("...", ".#.", "###", ".#.", "..."),
}
HEADS = (".#...#...#.", "###.###.###", "###.###.###", ".#...#...#.", "###.###.###")


def _capsule(w: int, h: int) -> tuple[np.ndarray, np.ndarray]:
    """Distance to the spine of a rounded ``w`` x ``h`` capsule, and where the surface faces the top-left light."""
    r = min(w, h) / 2.0
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32) + 0.5
    if h >= w:
        dx, dy = xx - w / 2.0, yy - np.clip(yy, r, h - r)
    else:
        dx, dy = xx - np.clip(xx, r, w - r), yy - h / 2.0
    return np.hypot(dx, dy), (dx + dy) < 0


def plate(w_px: int, h_px: int, count: int | None = None, needs: bool = False):
    """The bubble at ``w_px`` x ``h_px`` screen px; ``count`` draws the folded orb's heads and number."""
    from PIL import Image

    w, h = max(4, w_px // PX), max(4, h_px // PX)
    r = min(w, h) / 2.0
    d, lit = _capsule(w, h)
    out = np.zeros((h, w, 4), np.uint8)
    yy, xx = np.mgrid[0:h, 0:w]
    body = d <= r - 0.1
    out[body] = (*OUTLINE, 255)
    rim = d <= r - 1.0
    out[rim & lit] = (*RIM_LIGHT, 255)
    out[rim & ~lit] = (*RIM_DARK, 255)
    mid = d <= r - 1.6
    out[mid] = (*RIM, 255)
    glass = d <= r - 2.2
    across = (xx + 0.5) / w if h > w else (yy + 0.5) / h
    fall = 0.55 * (1.0 - across) + 0.45 * np.clip(1.0 - d / max(1.0, r - 2.2), 0, 1)
    dither = np.array(BAYER, np.float32)[(yy & 3) * 4 + (xx & 3)] / 16.0
    level = np.floor(fall * 4.0 + dither) / 4.0
    tint = GLASS_LOW + (GLASS_TOP - GLASS_LOW) * level[..., None]
    out[glass, :3] = tint[glass].astype(np.uint8)
    out[glass, 3] = 238
    streak = glass & lit & (d > r - 3.4) & (d <= r - 2.6)
    out[streak, :3] = (out[streak, :3] * 0.5 + np.array(SHINE) * 0.5).astype(np.uint8)
    for x, y, a in _shine(r):
        if glass[y, x]:
            out[y, x] = (*SHINE, a)
    if count is not None:
        _orb(out, w, h, count, needs)
    img = Image.fromarray(out, "RGBA")
    return img.resize((w * PX, h * PX), Image.NEAREST)


def _shine(r: float):
    """A short bright arc inside the first cap's top-left, like light on a soap bubble."""
    c, k = r, r - 4.2
    for deg, a in ((200, 150), (215, 230), (230, 250), (245, 230), (260, 150)):
        t = np.radians(deg)
        yield int(c + k * np.cos(t)), int(c + k * np.sin(t)), a


def _orb(out: np.ndarray, w: int, h: int, count: int, needs: bool) -> None:
    text = str(count) if count < 100 else "99+"
    _stamp(out, HEADS, (w - len(HEADS[0])) // 2, h // 2 - 6, INK_DARK, INK)
    glyphs = [DIGITS[c] for c in text]
    tw = len(glyphs) * 4 - 1
    x0 = (w - tw) // 2
    for i, g in enumerate(glyphs):
        _stamp(out, g, x0 + i * 4, h // 2 + 1, INK_DARK, INK)
    if needs:
        gx, gy = w - 6, 3
        for dx, dy in ((1, 0), (0, 1), (1, 1), (2, 1), (1, 2)):
            out[gy + dy, gx + dx] = (*AMBER, 255)
        out[gy, gx + 1] = (255, 236, 170, 255)


def _stamp(out: np.ndarray, rows, x0: int, y0: int, shade, ink) -> None:
    """A 1-bit glyph with a one-pixel drop shade under and right."""
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == "#" and 0 <= y0 + y + 1 < out.shape[0] and 0 <= x0 + x + 1 < out.shape[1]:
                out[y0 + y + 1, x0 + x + 1] = (*shade, 255)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == "#" and 0 <= y0 + y < out.shape[0] and 0 <= x0 + x < out.shape[1]:
                out[y0 + y, x0 + x] = (*ink, 255)


def head(sprite, side: int):
    """The head of ``sprite`` (an RGBA cell) as ``side`` x ``side`` art px, or None for an empty cell."""
    from PIL import Image

    box = sprite.getbbox() if sprite is not None else None
    if not box:
        return None
    alpha = np.asarray(sprite.getchannel("A"))
    wide, tall = box[2] - box[0], box[3] - box[1]
    if wide > 0.8 * tall:  # a squat body is all head: the whole of it
        span = max(wide, tall) + 2
        left, top = (box[0] + box[2] - span) // 2, (box[1] + box[3] - span) // 2
        return sprite.crop((left, top, left + span, top + span)).resize((side, side), Image.NEAREST)
    span = max(8, round(tall * 0.5))
    top = box[1] + round(tall * 0.3) - span // 2
    rows = alpha[max(0, top):top + span]
    xs = np.nonzero(rows > 32)[1]
    cx = int(np.median(xs)) if xs.size else (box[0] + box[2]) // 2
    left = cx - span // 2
    crop = sprite.crop((left, top, left + span, top + span))
    return crop.resize((side, side), Image.NEAREST)


def portrait(sprite, status: str, clone: bool = False, lit: bool = False):
    """One round portrait, ``CIRCLE`` screen px: dark well, the head, a ring in its state's colour."""
    from PIL import Image

    from cli_avatars.app.avatar_bar import CIRCLE

    n = CIRCLE // PX
    out = np.zeros((n, n, 4), np.uint8)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) + 0.5
    d = np.hypot(xx - n / 2.0, yy - n / 2.0)
    r = n / 2.0
    out[d <= r - 0.05] = (*OUTLINE, 255)
    ring = _rgb(colour(status))
    if lit:
        ring = GOLD
    out[d <= r - 1.0] = (*ring, 255)
    inner = d <= r - 2.0
    out[inner] = (*WELL, 255)
    face = head(sprite, n - 3)
    if face is not None:
        px = np.asarray(face.convert("RGBA"))
        o = 1
        sub = out[o + 1:o + 1 + px.shape[0], o + 1:o + 1 + px.shape[1]]
        mask = (px[..., 3] > 96) & inner[o + 1:o + 1 + px.shape[0], o + 1:o + 1 + px.shape[1]]
        sub[mask] = px[mask]
        sub[mask, 3] = 255
    shade = (d > r - 3.0) & inner & ((xx + yy) > n)
    out[shade, :3] = (out[shade, :3] * 0.6).astype(np.uint8)
    hi = (n // 4, n // 4 - 1)
    out[hi[1], hi[0]] = (*SHINE, 200)
    out[hi[1] + 1, hi[0] - 1] = (*SHINE, 140)
    if clone:
        for x, y in ((n - 4, 3), (n - 5, 2), (n - 3, 2), (n - 4, 1), (n - 4, 2)):
            out[y, x] = (*CLONE, 255)
    return Image.fromarray(out, "RGBA").resize((n * PX, n * PX), Image.NEAREST)


def _rgb(hexa: str) -> tuple[int, int, int]:
    h = hexa.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
