"""CHAT-ATTACH.4: the attachments' look, drawn in code: pixel icons (scroll, picture, folder, clip) and the card a
file leaves in the chat, «saved in resources/», inside your maroon bubble on the right.
"""

from __future__ import annotations

import tkinter as tk

from cli_avatars.app import bubble_art as art

GOLD, GOLD_DIM, INK, MUTED = "#e8b04a", "#a88440", "#f6ebe2", "#8a8096"
SAVED, NEW = "#9ccf8a", "#7fd18b"
CARD_FILL, CARD_EDGE, CARD_LIGHT = "#3d1222", "#b8862e", "#4e1a2e"
PX = 2

ICONS = {
    "file": ("gggggg....", "gppppgg...", "gppppgGg..", "gppppggggg", "gppppppppg", "gpddddddpg", "gppppppppg",
             "gpddddddpg", "gppppppppg", "gpddddpppg", "gppppppppg", "gggggggggg"),
    "image": ("gggggg....", "gppppgg...", "gppppgGg..", "gppppggggg", "gppppppppg", "gpppppyypg", "gpppppyypg",
              "gpppbppppg", "gppbbbpppg", "gpbbbbbbpg", "gppppppppg", "gggggggggg"),
    "folder": ("..........", "ggggg.....", "gGGGGg....", "gggggggggg", "gGGGGGGGGg", "gGGGGGGGGg", "gGGGGGGGGg",
               "gGGGGGGGGg", "gGGGGGGGGg", "gggggggggg", "..........", ".........."),
    "clip": ("...ggg....", "..g...g...", "..g.g.g...", "..g.g.g...", "..g.g.g...", "..g.g.g...", "..g.g.g...",
             "..g.g.g...", "..g...g...", "...g.g....", "....g.....", ".........."),
}
COLORS = {"g": GOLD, "G": GOLD_DIM, "p": "#d8c8a8", "d": "#8a7a62", "y": "#ffd870", "b": "#6a8a5a"}
IMAGES = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp")


def kind_of(name: str) -> str:
    return "image" if name.lower().endswith(IMAGES) else "file"


def icon(widget, name: str, scale: int = PX, tint: str | None = None):
    """The ``name`` icon at ``scale`` for ``widget``'s root, cached there (``tint`` recolours its gold)."""
    root = widget._root()
    cache = root.__dict__.setdefault("_attach_icons", {})
    key = (name, scale, tint)
    if key not in cache:
        rows = ICONS[name]
        image = tk.PhotoImage(master=root, width=len(rows[0]) * scale, height=len(rows) * scale)
        colors = dict(COLORS, g=tint or GOLD)
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in colors:
                    image.put(colors[ch], to=(x * scale, y * scale, x * scale + scale, y * scale + scale))
        cache[key] = image
    return cache[key]


def size_label(size: int) -> str:
    from chat_context.attach import size_label as label

    return label(size)


def fit(font, text: str, width: int) -> str:
    """``text`` cut with an ellipsis to ``width`` pixels of ``font``."""
    if font.measure(text) <= width:
        return text
    while text and font.measure(text + "…") > width:
        text = text[:-1]
    return text + "…"


def draw_card(view, message: dict, top: int, width: int, margin: int, pad: int, side: int, gap: int) -> int:
    """An ``attached`` event on ``view``'s canvas: your bubble (name, time) holding the file's card; its height."""
    c, tags = view.canvas, (message["id"], "bubble")
    look = art.OWNER
    saved = f"saved in {message.get('where', 'resources/')} · {size_label(message['size'])}"
    pic = icon(view, kind_of(message["name"]), 3)
    room = min(420, width - 2 * margin - side - 60) - pic.width() - 36
    name = fit(view.head, message["name"], max(60, room))
    inner = pic.width() + 30 + max(view.head.measure(name), view.small.measure(saved), 60)
    box_w = inner + 2 * pad
    x0 = width - margin - side - 8 - box_w
    head_h, small_h = view.head.metrics("linespace"), view.small.metrics("linespace")
    card_top = top + pad - 2 + head_h + 7
    body = max(pic.height(), head_h + 3 + small_h)
    card_bottom = card_top + 8 + body + 9
    bottom = card_bottom + pad - 2
    art.frame(c, (x0, top, x0 + box_w, bottom), look, "", tags)
    who = c.create_text(x0 + pad, top + pad - 2, text="You", anchor="nw", font=view.head, fill=look["name"],
                        tags=tags)
    c.create_text(c.bbox(who)[2] + 8, top + pad - 1, text=message.get("clock", ""), anchor="nw", font=view.small,
                  fill=look["clock"], tags=tags)
    cx0, cx1 = x0 + pad, x0 + box_w - pad
    c.create_rectangle(cx0 + 2, card_top + 2, cx1 + 2, card_bottom + 2, fill=art.SHADOW, width=0, tags=tags)
    c.create_rectangle(cx0, card_top, cx1, card_bottom, fill=CARD_EDGE, width=0, tags=tags)
    c.create_rectangle(cx0 + 1, card_top + 1, cx1 - 1, card_bottom - 1, fill=CARD_FILL, width=0, tags=tags)
    c.create_rectangle(cx0 + 1, card_top + 1, cx1 - 1, card_top + 2, fill=CARD_LIGHT, width=0, tags=tags)
    mid = card_top + 8 + body // 2
    c.create_image(cx0 + 10, mid, image=pic, anchor="w", tags=tags)
    tx, ty = cx0 + 20 + pic.width(), mid - (head_h + 3 + small_h) // 2
    c.create_text(tx, ty, text=name, anchor="nw", font=view.head, fill=INK, tags=tags)
    c.create_text(tx, ty + head_h + 3, text=saved, anchor="nw", font=view.small, fill=SAVED, tags=tags)
    c.create_image(width - margin - side, top + 2, image=art.portrait(view, "owner", ""), anchor="nw", tags=tags)
    return bottom - top + gap
