"""DOOR-COUNTS plaque art for the Topics strip (``door_totals``): the counts as a small iron-hung plaque. No Tk.

Tiny code-drawn icons and digits in the chosen text face (3x5 under Pixel, FONT.1): crown (orchestrators),
figure (agents), spark (subagents), bubble (conversations), pennant (open topics); a zero dims. Pending
decisions add a red wax seal with its count.
"""

from __future__ import annotations

import text_fonts as fonts
from cli_avatars.app import art_words as words
from cli_avatars.app.throne_model import GOLD
from cli_avatars.app.throne_px import Buf, t35, to_image, tone

WOOD, WOOD_HI, WOOD_LO, FACE, IRON = "#8a5a34", "#b07a48", "#4e3018", "#171022", "#6a6a80"
SEAL, SEAL_LO, SEAL_HI, SEAL_INK = "#c0283c", "#6e1020", "#ff6a70", "#ffe6b0"

ICONS = {
    "orchestrators": (GOLD, ("1.1.1", "11111", "11111", "1...1", "11111")),
    "agents": ("#f0e6c8", (".11..", ".11..", "1111.", ".11..", "1..1.")),
    "subagents": ("#b48cff", ("..1..", ".111.", "11111", ".111.", "..1..")),
    "conversations": ("#8fd0ff", ("11111", "1...1", "11111", ".1...", "1....")),
    "open_topics": ("#8fe08a", ("1111.", "11111", "1111.", "1....", "1....")),
}
SHOWN = tuple(ICONS)


def _icon(b: Buf, x: int, y: int, key: str, lit: bool) -> None:
    colour, rows = ICONS[key]
    colour = colour if lit else tone(colour, 0.38)
    for dy, row in enumerate(rows):
        for dx, ch in enumerate(row):
            if ch == "1":
                b.px(x + dx, y + dy, colour)


def _number(n: int) -> str:
    return str(n) if n < 100 else "99+"


def plaque_image(counts: dict, chains: bool = True, scale: int = 1):
    """The plaque at ``scale``: two chains, the board, the icons and, when any wait, the seal.

    FONT.1: the numbers use the chosen face at full resolution; the 3x5 pixel digits only under Pixel.
    """
    cells = [(key, _number(int(counts.get(key, 0)))) for key in SHOWN]
    font = words.face(8, bold=True) if fonts.readable() else None
    spans = [words.cells(words.width(text, font) + scale, scale) if font else len(text) * 4 - 1 for _k, text in cells]
    width = 4 + sum(6 + span + 3 for span in spans) - 3 + 4
    inner = max(8, words.cells(font.getbbox("0")[3] - font.getbbox("0")[1] + 4 * scale, scale)) if font else 8
    pending = int(counts.get("decisions", 0))
    seal = 11 if pending else 0
    b = Buf(width + seal, 4 + inner + 5)
    for x in (3, width - 4):
        for y in range(0, 4, 2):
            b.px(x, y, IRON)
            b.px(x, y + 1, "#3a3a48")
    rim = SEAL if pending else WOOD
    b.rect(0, 4, width, inner + 5, WOOD_LO)
    b.rect(0, 4, width, inner + 4, rim)
    b.rect(1, 5, width - 2, 1, SEAL_HI if pending else WOOD_HI)
    b.rect(2, 6, width - 4, inner, FACE)
    b.rect(2, 6, width - 4, 1, tone(GOLD, 0.35))
    for x, y in ((0, 4), (width - 1, 4), (0, inner + 7), (width - 1, inner + 7)):
        b.px(x, y, GOLD)
    x, icon_y, marks = 4, 6 + (inner - 5) // 2, []
    for (key, text), span in zip(cells, spans, strict=True):
        lit = text != "0"
        _icon(b, x, icon_y, key, lit)
        if font is None:
            t35(b, x + 6, 8, text, "#f0e6c8" if lit else "#5a5670", sh="#08060c")
        marks.append((x + 6, text, "#f0e6c8" if lit else "#8a86a0"))
        x += 6 + span + 3
    if pending:
        _seal(b, width - 2, 3, _number(pending) if pending < 10 else "9+", font is None)
    image = words.up(to_image(b), scale)
    if font is not None:
        for mx, text, ink in marks:
            words.write(image, mx * scale, 6 * scale, text, ink, font, "#08060c", box=inner * scale)
        if pending:
            small = fonts.pil_font(min(fonts.px(8), 9 * scale), True)
            words.write(image, (width + 5) * scale, 3 * scale, _number(pending) if pending < 10 else "9+", SEAL_INK,
                        small, SEAL_LO, align="c", box=13 * scale)
    return image if chains else image.crop((0, 3 * scale, image.width, image.height))


def _seal(b: Buf, x: int, y: int, text: str, pixel: bool = True) -> None:
    """A red wax seal, 13 px round, its count pressed in (in the 3x5 font when ``pixel``)."""
    for dy in range(13):
        for dx in range(13):
            d = ((dx - 6) ** 2 + (dy - 6) ** 2) ** 0.5
            if d <= 6.4:
                shade = SEAL_LO if d > 5.4 or dy > 9 else SEAL_HI if dx + dy < 7 else SEAL
                b.px(x + dx, y + dy, shade)
    for dx, dy in ((0, 5), (12, 7), (6, 0), (5, 12)):
        b.px(x + dx, y + dy, SEAL_LO)
    if pixel:
        t35(b, x + 6 + 1, y + 4, text, SEAL_INK, align="c", sh=SEAL_LO)

