"""CHAT-BUBBLES.2: the bubbles' dungeon palette and the speakers' pixel portraits, drawn in code.

The owner is a hooded keeper in maroon and gold; each CLI is a visored familiar in its own colour (``chat_clis``),
its gem on the chest. One ``PhotoImage`` per speaker, made once per root and reused by every bubble.
"""

from __future__ import annotations

import tkinter as tk

BG = "#17131c"
SHADOW = "#0b090e"
OWNER = {"fill": "#5e1b30", "light": "#7a2a42", "edge": "#b8862e", "rivet": "#f0c060", "name": "#f0c060",
         "clock": "#c9a3ad", "ink": "#f6ebe2"}
CLI = {"fill": "#262029", "light": "#342c39", "edge": "#4a3f50", "rivet": "#6a5c72", "clock": "#8f8598",
       "ink": "#e8e0d6"}
TOOL_INK = "#9488a0"
OK_INK = "#7fd18b"
ERR_INK = "#ff8a7a"
STOP_INK = "#e8b04a"
APP_INK = "#8a8096"
STOP_FILL, STOP_HOVER, STOP_EDGE = "#3a1420", "#5e1b30", "#b8862e"
PX = 3

KEEPER = (
    "...oooo...",
    "..ohhhho..",
    ".ohhHHhho.",
    ".ohHsssHo.",
    "ohHsesesHo",
    "ohHsssssHo",
    ".oHssmsHo.",
    ".ogHHHHgo.",
    "ohgghhggho",
    "ohhhgGhhho",
)
FAMILIAR = (
    "..oooooo..",
    ".occCCcco.",
    "occCCCCcco",
    "ocooooooco",
    "ocoeooeoco",
    "ocooooooco",
    ".occcccco.",
    "..oCggCo..",
    ".occgGgco.",
    "occcccccco",
)


def _shade(color: str, k: float) -> str:
    r, g, b = (int(color[i:i + 2], 16) for i in (1, 3, 5))
    mix = (lambda v: min(255, int(v + (255 - v) * (k - 1)))) if k > 1 else (lambda v: int(v * k))
    return "#{:02x}{:02x}{:02x}".format(mix(r), mix(g), mix(b))


def palette(role: str, color: str) -> dict:
    """The pixel colours of a speaker's portrait."""
    if role == "owner":
        return {"o": "#1a0a10", "h": "#7a2238", "H": "#4e1424", "s": "#e9c19a", "e": "#2a1a10", "m": "#b0705a",
                "g": "#c8962e", "G": "#ffd870"}
    return {"o": "#0e0b12", "c": _shade(color, 0.55), "C": color, "e": _shade(color, 1.6), "g": _shade(color, 0.8),
            "G": "#ffffff"}


def portrait(widget, role: str, color: str):
    """The speaker's portrait for ``widget``'s root, cached on it."""
    root = widget._root()
    cache = root.__dict__.setdefault("_bubble_portraits", {})
    key = (role, color)
    if key not in cache:
        rows = KEEPER if role == "owner" else FAMILIAR
        colors = palette(role, color)
        image = tk.PhotoImage(master=root, width=len(rows[0]) * PX, height=len(rows) * PX)
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in colors:
                    image.put(colors[ch], to=(x * PX, y * PX, x * PX + PX, y * PX + PX))
        cache[key] = image
    return cache[key]


def frame(canvas, box: tuple[int, int, int, int], look: dict, accent: str, tags: tuple) -> list[int]:
    """A bubble's plate: drop shadow, edge with pixel-notched corners, fill, top light, rivets, the speaker's stripe."""
    x0, y0, x1, y1 = box
    n = PX
    items = [canvas.create_rectangle(x0 + n, y0 + n, x1 + n, y1 + n, fill=SHADOW, width=0, tags=tags),
             canvas.create_rectangle(x0, y0, x1, y1, fill=look["edge"], width=0, tags=tags),
             canvas.create_rectangle(x0 + 2, y0 + 2, x1 - 2, y1 - 2, fill=look["fill"], width=0, tags=tags),
             canvas.create_rectangle(x0 + 2, y0 + 2, x1 - 2, y0 + 3, fill=look["light"], width=0, tags=tags)]
    for cx, cy in ((x0, y0), (x1 - n, y0), (x0, y1 - n), (x1 - n, y1 - n)):
        items.append(canvas.create_rectangle(cx, cy, cx + n, cy + n, fill=BG, width=0, tags=tags))
    for cx, cy in ((x0 + 4, y0 + 4), (x1 - 6, y0 + 4), (x0 + 4, y1 - 6), (x1 - 6, y1 - 6)):
        items.append(canvas.create_rectangle(cx, cy, cx + 2, cy + 2, fill=look["rivet"], width=0, tags=tags))
    if accent:
        items.append(canvas.create_rectangle(x0 + 2, y0 + 8, x0 + 4, y1 - 8, fill=accent, width=0, tags=tags))
    return items
