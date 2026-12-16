"""CHAT-ATTACH.4: the ``@`` list over the composer: the room's relative paths matching what follows ``@``.

Typing ``@`` (at the start or after a space) opens it over the transcript, just above the box; Up and Down move,
Tab or Enter (or a click) puts ``@<path>`` in the message, Escape closes it. While it is open Enter picks and never
sends. The paths come from ``chat_context.mentions`` only: the room's own files, nothing absolute or above it.
"""

from __future__ import annotations

import tkinter as tk

import text_fonts as fonts
from chat_context import mentions
from cli_avatars.app import attach_art as look

PANEL, EDGE, ROW_ON, INK, MUTED = "#14101a", "#7a5a22", "#3d1222", "#e8e0d6", "#8a8096"
ROW_H = 22


class MentionList:
    """Over ``box`` (a ``ComposerBox``); ``paths()`` gives the room's paths, ``[]`` when it has no folder."""

    def __init__(self, box, paths) -> None:
        self.box, self.paths = box, paths
        self.items: list[str] = []
        self.at = 0
        self.selected = 0
        self.body = fonts.tk_font(box, 9)
        self.small = fonts.tk_font(box, 8)
        self.panel = tk.Canvas(box.winfo_toplevel(), bg=PANEL, highlightthickness=1, highlightbackground=EDGE,
                               height=ROW_H, cursor="hand2")
        self.panel.bind("<Button-1>", self._click)
        self.panel.bind("<Motion>", self._motion)
        box.keyhook = self._enter
        text = box.text
        text.bind("<KeyRelease>", self._typed, add="+")
        for key, step in (("<Up>", -1), ("<Down>", 1)):
            text.bind(key, lambda _e, s=step: self._move(s), add="+")
        text.bind("<Tab>", lambda _e: self._pick() if self.opened() else None, add="+")
        text.bind("<Escape>", lambda _e: self.close() if self.opened() else None, add="+")
        text.bind("<FocusOut>", lambda _e: self.box.after(150, self._focus_gone), add="+")

    def opened(self) -> bool:
        return bool(self.items) and bool(self.panel.winfo_ismapped())

    def close(self) -> str:
        self.items = []
        self.panel.place_forget()
        return "break"

    def refresh(self) -> None:
        """Read the text before the cursor and open, update or close the list."""
        text = self.box.text
        before = text.get("1.0", "insert")
        found = mentions.complete(before, len(before), self.paths() or [])
        if found is None or not found[1]:
            self.close()
            return
        at, items = found
        if items != self.items:
            self.selected = 0
        self.at, self.items = at, items
        self._draw()

    def _typed(self, event) -> None:
        if event.keysym in ("Up", "Down", "Tab", "Escape", "Return", "KP_Enter"):
            return
        self.refresh()

    def _enter(self, event) -> bool:
        """The composer's Enter: picks while the list is open (and never sends then)."""
        if not self.opened() or event.state & 0x0001:
            return False
        self._pick()
        return True

    def _move(self, step: int):
        if not self.opened():
            return None
        self.selected = (self.selected + step) % len(self.items)
        self._draw()
        return "break"

    def _pick(self, index: int | None = None) -> str:
        if not self.items:
            return "break"
        path = self.items[self.selected if index is None else index]
        text = self.box.text
        before = text.get("1.0", "insert")
        whole = text.get("1.0", "end-1c")
        cursor = len(before)
        new, caret = mentions.pick(whole, cursor, self.at, path)
        text.delete("1.0", "end")
        text.insert("1.0", new)
        text.mark_set("insert", f"1.0+{caret}c")
        self.box._fit()
        self.close()
        return "break"

    def _draw(self) -> None:
        c, box = self.panel, self.box
        c.delete("all")
        width = max(240, min(460, box.master.winfo_width()))
        head = self._head()
        c.config(width=width, height=head + ROW_H * len(self.items) + 4)
        c.create_text(10, 5, text="ROOM FILES", anchor="nw", font=self.small, fill=look.GOLD)
        c.create_text(width - 10, 5, text="Tab adds · Esc closes", anchor="ne", font=self.small, fill=MUTED)
        c.create_line(8, head - 3, width - 8, head - 3, fill=EDGE)
        for n, path in enumerate(self.items):
            y = head + n * ROW_H
            on = n == self.selected
            if on:
                c.create_rectangle(2, y, width - 2, y + ROW_H - 2, fill=ROW_ON, outline="")
                c.create_rectangle(2, y, 4, y + ROW_H - 2, fill=look.GOLD, outline="")
            kind = "file" if "/" not in path else look.kind_of(path)
            c.create_image(12, y + ROW_H // 2 - 1, image=look.icon(c, kind, 1, tint=None if on else MUTED), anchor="w")
            c.create_text(30, y + ROW_H // 2 - 1, text=look.fit(self.body, "@" + path, width - 44), anchor="w",
                          font=self.body, fill=INK if on else MUTED)
        c.place(in_=box, x=0, y=-6, anchor="sw")
        tk.Misc.lift(c)

    def _head(self) -> int:
        return self.small.metrics("linespace") + 12

    def _row(self, y: int) -> int | None:
        head = self._head()
        n = (y - head) // ROW_H
        return n if 0 <= n < len(self.items) and y >= head else None

    def _click(self, event) -> None:
        n = self._row(event.y)
        if n is not None:
            self._pick(n)
            self.box.text.focus_set()

    def _motion(self, event) -> None:
        n = self._row(event.y)
        if n is not None and n != self.selected:
            self.selected = n
            self._draw()

    def _focus_gone(self) -> None:
        try:
            focus = self.box.focus_get()
        except (tk.TclError, KeyError):
            focus = None
        if focus is not self.box.text and focus is not self.panel:
            self.close()
