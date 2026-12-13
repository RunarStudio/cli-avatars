"""REPOS.1 art, drawn in code: the in-use seal of a Repos row. No Tk.

The seal is a round wax seal pressed with a rune: dark plum and unlit while nobody works in the repo, ember with
a gold rune and a soft halo while someone does.
"""

from __future__ import annotations

from cli_avatars.app.throne_px import Buf, to_image

DARK, DARK_HI, DARK_LO = "#3a2c4d", "#4e3d66", "#1c1426"
LIT, LIT_HI, LIT_LO, HALO = "#ff7a1e", "#ffc44a", "#a8340e", "#ffcf4a"
RUNE_DARK, RUNE_LIT = "#5a4a72", "#fff0a0"
RUNE = ("..1..", ".111.", "1.1.1", "..1..", ".1.1.")


def _seal(b: Buf, x: int, y: int, r: int, lit: bool) -> None:
    mid, hi, lo = (LIT, LIT_HI, LIT_LO) if lit else (DARK, DARK_HI, DARK_LO)
    if lit:
        for dy in range(-r - 3, r + 4):
            for dx in range(-r - 3, r + 4):
                d = (dx * dx + dy * dy) ** 0.5
                if r < d <= r + 3:
                    b.px(x + dx, y + dy, HALO, 0.35 * (1 - (d - r) / 3))
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            d = (dx * dx + dy * dy) ** 0.5
            if d <= r + 0.4:
                shade = lo if d > r - 1 or dy > r * 0.5 else hi if dx + dy < -r * 0.6 else mid
                b.px(x + dx, y + dy, shade)
    for dx, dy in ((-r, -1), (r, 1), (1, -r), (-1, r)):
        b.px(x + dx, y + dy, lo)
    ink = RUNE_LIT if lit else RUNE_DARK
    for ry, row in enumerate(RUNE):
        for rx, ch in enumerate(row):
            if ch == "1":
                b.px(x - 2 + rx, y - 2 + ry, ink)


def seal_image(lit: bool, size: int = 22):
    """The row's seal at 1x, ``size`` pixels square."""
    b = Buf(size, size)
    _seal(b, size // 2, size // 2, size // 2 - 4, lit)
    return to_image(b)
