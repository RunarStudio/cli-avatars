"""CHAT-CARD.5: recolour a built Tk tree into the dark dungeon card and back, by colour maps. No new widgets.

``skin(root, colours, kept)`` walks ``root`` and its children and swaps every colour option found in ``colours``
(``colours["fg"]``, when given, for the text options), remembering each widget's old value in ``kept``;
``unskin(kept)`` puts them back. Text keeps its contrast: a foreground is swapped only where the widget's background
ends up dark. Widgets made later keep their own colours
until the next walk; a widget gone since is skipped.
"""

from __future__ import annotations

import tkinter as tk

OPTIONS = ("bg", "fg", "activebackground", "activeforeground", "highlightbackground", "highlightcolor",
           "disabledforeground", "insertbackground", "selectcolor", "troughcolor")
FOREGROUND = ("fg", "activeforeground", "disabledforeground", "insertbackground")

CHAT = {"#0d0d1a": "#18141d", "#12121f": "#1d1822", "#08080f": "#130f17", "#334477": "#4b1829",
        "#4466aa": "#6b2339", "#5577cc": "#6b233a", "#55556a": "#7e7389", "#e8e6f4": "#eee5db",
        "#9a98b8": "#9b8fa5", "#666688": "#5b5061", "#111133": "#1d1822"}
SHEET = {"#d8c8a0": "#1d1822", "#efe3c2": "#262029", "#8a6a3a": "#5a4630", "#2c2018": "#2e2234",
         "#4a3a2a": "#3a2a30",
         "fg": {"#2a1c10": "#eee5db", "#6b5233": "#a89cb2", "#a02818": "#ff8a7a", "#7a1f3d": "#e8b04a",
                "#8a6a3a": "#a88440"}}


def dark(colour: str) -> bool:
    """Whether a ``#rrggbb`` colour is dark enough for light text."""
    if not isinstance(colour, str) or len(colour) != 7 or not colour.startswith("#"):
        return True
    r, g, b = (int(colour[i:i + 2], 16) for i in (1, 3, 5))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110


def skin(root, colours: dict[str, str], kept: dict) -> int:
    """Swap ``colours`` in ``root``'s tree; ``kept`` gathers ``{widget: {option: old}}``; how many swaps."""
    text = colours.get("fg") or colours
    done = 0
    stack = [root]
    while stack:
        widget = stack.pop()
        try:
            stack.extend(widget.winfo_children())
            keys = widget.keys()
        except tk.TclError:
            continue
        old, new = {}, {}
        for option in OPTIONS:
            if option not in keys:
                continue
            try:
                value = str(widget.cget(option)).lower()
            except tk.TclError:
                continue
            table = text if option in FOREGROUND else colours
            if isinstance(table.get(value), str):
                old[option], new[option] = value, table[value]
        if not dark(new.get("bg", _get(widget, "bg"))):
            old = {k: v for k, v in old.items() if k not in FOREGROUND}
        if not old:
            continue
        try:
            widget.configure(**{option: new[option] for option in old})
        except tk.TclError:
            continue
        kept.setdefault(widget, {}).update(old)
        done += len(old)
    return done


def follow(root, on: bool, colours: dict[str, str], kept: dict) -> None:
    """``skin`` while ``on``, else put back what it swapped."""
    if on:
        skin(root, colours, kept)
    elif kept:
        unskin(kept)


def unskin(kept: dict) -> None:
    """Put back what ``skin`` swapped; ``kept`` is emptied."""
    for widget, old in list(kept.items()):
        try:
            if widget.winfo_exists():
                widget.configure(**old)
        except tk.TclError:
            continue
    kept.clear()


def _get(widget, option: str) -> str:
    try:
        return str(widget.cget(option)).lower()
    except tk.TclError:
        return ""
