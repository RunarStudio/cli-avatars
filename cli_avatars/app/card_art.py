"""CHAT-CARD.5: the dark task card's look, drawn in code: the crest, the pixel-gold title, the plate and its rule.

The title is set in the bundled Atkinson Hyperlegible Bold without smoothing at 1x, filled with a gold ramp over a
wine shadow, then doubled with NEAREST so it reads as pixel lettering at any size; it wraps to two lines and ends
in «…» past them. Without Pillow's face (the Pixel font pick) the header falls back to a Tk label.
"""

from __future__ import annotations

import tkinter as tk

import text_fonts as fonts

PLATE, PLATE_LOW, PLATE_TOP = "#211a25", "#1a151e", "#2a2230"
RULE, RULE_LOW, RIVET = "#b8862e", "#4a3418", "#f0c060"
GOLD, GOLD_DIM, INK, MUTED = "#e8b04a", "#a88440", "#efe6dc", "#9b8fa5"
CHIP_FILL, CHIP_LIT, CHIP_EDGE = "#5e1b30", "#7a2a42", "#b8862e"
BADGE_FILL, MENU_BG = "#2a1420", "#1d1822"
STATES = {"todo": "#6a7fa8", "doing": "#e08a3a", "review": "#9a6ad0", "done": "#5fb06e", "blocked": "#e0563a"}
RAMP = ((255, 222, 128), (198, 134, 40))
SHADOW = (58, 18, 34)
SCALE = 2
TITLE_PX = 11
CREST = (
    "....ggg....",
    "...gRRRg...",
    "..gRrrrRg..",
    ".gRrrGrrRg.",
    "gRrrGYGrrRg",
    "gRrGYwYGrRg",
    "gRrrGYGrrRg",
    ".gRrrGrrRg.",
    "..gRrrrRg..",
    "...gRRRg...",
    "....ggg....",
)
CREST_COLORS = {"g": "#e8b04a", "R": "#7a2238", "r": "#4e1424", "G": "#b8862e", "Y": "#ffd870", "w": "#fff4d0"}


def crest(widget, scale: int = 3) -> tk.PhotoImage:
    """The card's crest, a wine diamond set in gold with a lit gem, cached on the root."""
    root = widget._root()
    cache = root.__dict__.setdefault("_card_crest", {})
    if scale not in cache:
        img = tk.PhotoImage(master=root, width=len(CREST[0]) * scale, height=len(CREST) * scale)
        for y, row in enumerate(CREST):
            for x, ch in enumerate(row):
                if ch in CREST_COLORS:
                    img.put(CREST_COLORS[ch], to=(x * scale, y * scale, x * scale + scale, y * scale + scale))
        cache[scale] = img
    return cache[scale]


def _face():
    from PIL import ImageFont

    paths = fonts.files("atkinson")
    if not paths or not paths[1].is_file():
        return None
    return ImageFont.truetype(str(paths[1]), TITLE_PX)


def title_lines(text: str, room: int, face, lines: int = 2) -> list[str]:
    """``text`` cut into at most ``lines`` lines of ``room`` 1x pixels, the last ending in «…» when it overflows."""
    words, out, line = text.split(), [], ""
    for word in words:
        test = f"{line} {word}".strip()
        if face.getlength(test) <= room or not line:
            line = test
            continue
        out.append(line)
        line = word
    out.append(line)
    if len(out) > lines:
        out = out[:lines]
        out[-1] += " …"
    last = out[-1]
    while face.getlength(last) > room and len(last) > 2:
        last = last[:-3].rstrip() + "…"
    out[-1] = last
    return out


def title_image(widget, text: str, room_px: int):
    """The pixel-gold title for ``room_px`` screen pixels, on a clear ground, as a ``PhotoImage``; ``None`` without
    the face."""
    try:
        from PIL import Image, ImageDraw, ImageTk
    except ImportError:
        return None
    face = _face()
    if face is None:
        return None
    lines = title_lines(text, max(40, room_px // SCALE - 2), face)
    ascent, descent = face.getmetrics()
    step = ascent + descent + 1
    w = max(int(face.getlength(line)) for line in lines) + 2
    h = step * len(lines) + 1
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    draw.fontmode = "1"
    for n, line in enumerate(lines):
        draw.text((0, n * step), line, fill=255, font=face)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    img.paste(Image.new("RGBA", (w, h), (*SHADOW, 255)), (1, 1), mask)
    ramp = Image.new("RGBA", (w, h))
    paint = ImageDraw.Draw(ramp)
    for y in range(h):
        t = (y % step) / max(1, step - 1)
        paint.line([(0, y), (w, y)], fill=(*(int(a + (b - a) * t) for a, b in zip(*RAMP, strict=True)), 255))
    img.paste(ramp, (0, 0), mask)
    img = img.resize((w * SCALE, h * SCALE), Image.NEAREST)
    return ImageTk.PhotoImage(img, master=widget)


def plate(canvas: tk.Canvas, width: int, height: int) -> None:
    """The header's plate: a dark ramp, a lit top edge, rivets, and a gold rule with its shadow at the foot."""
    top, low = (int(PLATE_TOP[i:i + 2], 16) for i in (1, 3, 5)), (int(PLATE_LOW[i:i + 2], 16) for i in (1, 3, 5))
    top, low = list(top), list(low)
    for y in range(0, height - 3, 2):
        t = y / max(1, height - 4)
        canvas.create_rectangle(0, y, width, y + 2, width=0, fill="#{:02x}{:02x}{:02x}".format(
            *(int(a + (b - a) * t) for a, b in zip(top, low, strict=True))))
    canvas.create_line(0, 0, width, 0, fill="#3a3040")
    canvas.create_rectangle(0, height - 3, width, height - 1, fill=RULE, width=0)
    canvas.create_line(0, height - 1, width, height - 1, fill=RULE_LOW)
    for x in (4, width - 6):
        canvas.create_rectangle(x, 4, x + 2, 6, fill=RIVET, width=0)
        canvas.create_rectangle(x, height - 10, x + 2, height - 8, fill=RIVET, width=0)


def badge(canvas: tk.Canvas, x: int, y: int, state: str, font) -> int:
    """The state tag, right edge at ``x``: a lit gem and the state on a wine plate edged in its colour; its left."""
    colour = STATES.get(state, MUTED)
    w = font.measure(state) + 30
    h = font.metrics("linespace") + 8
    canvas.create_rectangle(x - w + 1, y + 1, x + 1, y + h + 1, fill="#0b090e", width=0)
    canvas.create_rectangle(x - w, y, x, y + h, fill=BADGE_FILL, outline=colour, width=1)
    gem = x - w + 9
    mid = y + h // 2
    canvas.create_rectangle(gem - 3, mid - 3, gem + 3, mid + 3, fill=colour, width=0)
    canvas.create_rectangle(gem - 3, mid - 3, gem - 1, mid - 1, fill="#ffffff" if state == "doing" else INK, width=0)
    canvas.create_text(gem + 8, mid, text=state, anchor="w", font=font, fill=INK)
    return x - w


def chip(canvas: tk.Canvas, x: int, y: int, text: str, font, lit: bool = False, tag: str = "chip") -> int:
    """A filled wine chip edged in gold, right edge at ``x``, tagged ``tag`` for clicks; its left."""
    w = font.measure(text) + 22
    h = font.metrics("linespace") + 8
    canvas.create_rectangle(x - w + 1, y + 1, x + 1, y + h + 1, fill="#0b090e", width=0, tags=tag)
    canvas.create_rectangle(x - w, y, x, y + h, fill=CHIP_LIT if lit else CHIP_FILL, outline=CHIP_EDGE, width=1,
                            tags=tag)
    canvas.create_text(x - w // 2, y + h // 2, text=text, font=font, fill=INK, tags=tag)
    return x - w
