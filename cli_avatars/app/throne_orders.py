"""ORDERS: the king's Orders scroll on a stand beside the throne, each open task with its bot.

Static: drawn with the room, so it changes only when the board's open tasks or their bots change.
A click on it opens the Board (``throne_panel``). No Tk here.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from cli_avatars.app import throne_model as tm
from cli_avatars.app.throne_px import BG, Buf, Sprite, mix, t35, tone

TITLE = "ORDERS"
EMPTY = "NOTHING OPEN"
NOBODY = "UNCLAIMED"
OPEN = (("doing", "busy"), ("blocked", "blocked"), ("review", "thinking"), ("todo", "idle"))
ROWS = 4
TITLE_CHARS = 12
ANCHOR = (0.905, 1.845, 0.0)
DEPTH = ANCHOR[0] + ANCHOR[1] + 1
PAPER_W, PAPER_H = 52, 69
SW, SH = PAPER_W + 10, 98
ROD, PAPER_Y = 6, 13
BOTTOM = PAPER_Y + PAPER_H
INK, RED, FADE = "#3b2416", "#7a1f3d", "#8a7458"
PAPER, LIGHT, SHADE, EDGE = tm.PARCH, "#ece0bf", "#bba77c", "#8a6e48"
WOOD, WOOD_D, WOOD_L, GLINT = "#5a3a20", "#2e1c10", "#8a5a34", "#fff0b0"
WAX, WAX_L, WAX_D = "#a3202e", "#e05a68", "#5e0e18"


@dataclass(frozen=True)
class Order:
    title: str
    who: str
    color: str
    cut: bool = False


@dataclass(frozen=True)
class Orders:
    rows: tuple[Order, ...] = ()
    more: int = 0


def orders(cards) -> Orders:
    """Open tasks (not done): doing, blocked, review, todo; newest first in each. At most ``ROWS``."""
    found = []
    for column, state in OPEN:
        rows = [c for c in cards or () if isinstance(c, dict) and c.get("column") == column]
        rows.sort(key=lambda c: str(c.get("title") or ""))
        rows.sort(key=lambda c: str(c.get("updated") or ""), reverse=True)
        for c in rows:
            title = fit(c.get("title"))
            found.append(Order(title, tm.who(c.get("assignee")) or NOBODY, tm.STATE_COLOR[state],
                               title != tm.label(c.get("title"), 1000)))
    return Orders(tuple(found[:ROWS]), max(0, len(found) - ROWS))


def fit(title: object) -> str:
    """The title in ``TITLE_CHARS``, cut after a whole word when one fills at least half the line."""
    full = tm.label(title, 1000)
    if len(full) <= TITLE_CHARS:
        return full
    cut = full[:TITLE_CHARS + 1].rfind(" ")
    return full[:cut] if cut >= TITLE_CHARS // 2 else full[:TITLE_CHARS]


def ink_lines(found: Orders) -> list[tuple[str, str]]:
    """The words on the paper under the title, with their ink."""
    if not found.rows:
        return [(EMPTY, INK)]
    out = []
    for row in found.rows:
        out += [(row.title, INK), (row.who, FADE if row.who == NOBODY else RED)]
    if found.more:
        out.append((f"+{found.more} MORE", RED))
    return out


def _top_left() -> tuple[int, int]:
    x, y = tm.iso(*ANCHOR)
    return x - SW // 2, y - SH + 1


def box() -> tuple[int, int, int, int]:
    """Screen box of the rod, rolls and paper at 1x: left, top, right, bottom. A click there opens the Board."""
    x, y = _top_left()
    return x + 3, y + ROD - 1, x + SW - 3, y + BOTTOM + 5


def hit(x: float, y: float) -> bool:
    x0, y0, x1, y1 = box()
    return x0 <= x < x1 and y0 <= y < y1


def _roll(b: Buf, x: int, y: int, w: int, h: int) -> None:
    """A rolled paper end: lit top, shaded belly, spiral end caps."""
    for j in range(h):
        b.rect(x + 1, y + j, w - 2, 1, tone(PAPER, (1.1, 1.02, 0.9, 0.78, 0.66, 0.55)[min(j, 5)]))
    b.rect(x + 3, y + 1, w - 6, 1, LIGHT)
    for cx in (x, x + w - 1):
        b.rect(cx, y, 1, h - 1, EDGE)
        b.px(cx, y + h // 2, INK)
        b.px(cx, y, tone(EDGE, 1.2))


def _paper(b: Buf, x: int, y: int) -> None:
    w, h = PAPER_W, PAPER_H
    curl = (EDGE, SHADE, tone(PAPER, 0.95))
    for j in range(h):
        b.rect(x, y + j, w, 1, PAPER if j % 9 else tone(PAPER, 0.97))
        for i, c in enumerate(curl):
            b.px(x + i, y + j, c)
            b.px(x + w - 1 - i, y + j, c)
    rnd = np.random.default_rng(2108)
    for px, py in rnd.integers((3, 2), (w - 3, h - 2), size=(60, 2)):
        b.px(x + int(px), y + int(py), SHADE if px % 3 else LIGHT, 0.5)
    for i in range(3, w - 3):
        b.px(x + i, y, SHADE, 0.7)
        b.px(x + i, y + h - 1, SHADE, 0.7)
    for sx, sy, r in ((w - 12, h - 14, 4), (8, 30, 3)):
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r:
                    b.px(x + sx + dx, y + sy + dy, SHADE, 0.18)


def _words(b: Buf, x: int, y: int, found: Orders) -> None:
    mid = x + PAPER_W // 2
    t35(b, mid, y + 3, TITLE, RED, align="c")
    for side in (-1, 1):
        a = mid + side * 15
        b.rect(min(a, a + side * 5), y + 5, 6, 1, INK)
        b.px(a + side * 7, y + 4, RED)
        b.px(a + side * 7, y + 6, RED)
        b.px(a + side * 6, y + 5, RED)
        b.px(a + side * 8, y + 5, RED)
    for i in range(4, PAPER_W - 4):
        b.px(x + i, y + 10, INK, 0.75 if (i + 1) % 6 else 0.3)
    lines = ink_lines(found)
    if not found.rows:
        t35(b, mid, y + 30, EMPTY, INK, align="c")
        t35(b, mid, y + 38, "ALL QUIET", FADE, align="c")
        return
    for n, row in enumerate(found.rows):
        top = y + 14 + n * 12
        wide = t35(b, x + 3, top, lines[2 * n][0], INK)
        if row.cut and len(row.title) < TITLE_CHARS - 1:
            b.px(x + 5 + wide, top + 4, INK)
            b.px(x + 7 + wide, top + 4, INK)
        gem = (x + 6, top + 8)
        b.px(gem[0], gem[1] - 1, mix(row.color, "#ffffff", 0.5))
        b.rect(gem[0] - 1, gem[1], 3, 1, row.color)
        b.px(gem[0], gem[1] + 1, tone(row.color, 0.55))
        t35(b, x + 10, top + 6, lines[2 * n + 1][0], lines[2 * n + 1][1])
    if found.more:
        t35(b, x + PAPER_W - 4, y + PAPER_H - 7, lines[-1][0], RED, align="r")


def _stand(b: Buf, cx: int) -> None:
    """The T-stand: pole behind the paper, tripod feet, crossbar with gold finials."""
    foot = SH - 1
    b.rect(cx - 1, ROD - 2, 3, foot - ROD, WOOD)
    b.rect(cx - 1, ROD - 2, 1, foot - ROD, WOOD_L)
    b.rect(cx + 1, ROD - 2, 1, foot - ROD, WOOD_D)
    b.rect(cx - 1, ROD - 5, 3, 3, tm.GOLD)
    b.px(cx - 1, ROD - 5, GLINT)
    b.px(cx, ROD - 6, tm.GOLD)
    for dx in (-6, 6):
        side = 1 if dx > 0 else -1
        b.line(cx, BOTTOM + 4, cx + dx, foot, WOOD_D)
        b.line(cx + side, BOTTOM + 4, cx + dx + side, foot, WOOD)
        b.rect(cx + dx - 1, foot, 3, 1, WOOD_D)
    left, right = cx - PAPER_W // 2 - 4, cx + PAPER_W // 2 + 3
    b.rect(left, ROD, right - left + 1, 2, WOOD)
    b.rect(left, ROD, right - left + 1, 1, WOOD_L)
    for ex in (left - 1, right - 1):
        b.rect(ex, ROD - 1, 3, 4, tm.GOLD)
        b.px(ex, ROD - 1, GLINT)
        b.px(ex + 2, ROD + 2, tone(tm.GOLD, 0.55))


def _seal(b: Buf, cx: int, y: int) -> None:
    """Wax seal pressed on the paper, a crown in it, two forked ribbons hanging over the bottom roll."""
    for dx, ln in ((-2, 13), (1, 11)):
        b.rect(cx + dx, y + 4, 2, ln, RED)
        b.rect(cx + dx, y + 4, 1, ln, tone(RED, 0.65))
        b.d[y + 3 + ln, cx + dx + (dx < 0)] = 0
    for j, (a, w) in enumerate(((2, 3), (1, 5), (0, 7), (0, 7), (0, 7), (1, 5), (2, 3))):
        b.rect(cx - 3 + a, y + j, w, 1, WAX)
    for px, py in ((-2, 2), (0, 2), (2, 2), (-2, 3), (-1, 3), (0, 3), (1, 3), (2, 3), (-1, 4), (0, 4), (1, 4)):
        b.px(cx + px, y + py, WAX_D)
    b.px(cx - 1, y + 1, WAX_L)
    b.px(cx - 2, y + 2, WAX_L)
    b.rect(cx - 1, y + 6, 3, 1, tone(WAX, 0.6))
    b.px(cx + 3, y + 3, tone(WAX, 0.6))


def sprites(found: Orders) -> tuple[Sprite, Sprite]:
    """The stand (lit by the room) and the scroll (kept readable), both anchored on the foot."""
    cx, px = SW // 2, SW // 2 - PAPER_W // 2
    stand, b = Buf(SW, SH), Buf(SW, SH)
    _stand(stand, cx)
    b.rect(px + 2, PAPER_Y - 2, PAPER_W, PAPER_H + 8, BG, 0.3)
    _roll(b, px - 2, ROD + 3, PAPER_W + 4, 4)
    _paper(b, px, PAPER_Y)
    _words(b, px, PAPER_Y, found)
    _roll(b, px - 2, BOTTOM, PAPER_W + 4, 5)
    _seal(b, px + 12, BOTTOM - 7)
    return Sprite(stand.d, cx, SH - 1), Sprite(b.d, cx, SH - 1)


def footprint(found: Orders) -> tuple[int, int, np.ndarray]:
    """Left, top and the opaque mask of stand and scroll in room pixels at 1x."""
    stand, scroll = sprites(found)
    x, y = _top_left()
    return x, y, (stand.data[..., 3] > 0) | (scroll.data[..., 3] > 0)


def cover(w: int, h: int) -> np.ndarray:
    """Room pixels the stand and scroll hide: the wall torches' glow and the motes stay behind them."""
    x, y, mask = footprint(Orders())
    out = np.zeros((h, w), bool)
    out[y:y + SH, x:x + SW] = mask
    return out


def draw(b: Buf, found: Orders) -> None:
    stand, scroll = sprites(found)
    x, y = b.g(*ANCHOR)
    b.paste(stand, x, y)
    b.paste(scroll, x, y, lit=True)
