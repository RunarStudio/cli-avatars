"""CHAT-ATTACH.4: the room panel of a task chat: its files, its index and the drop zone.

ROOM FILES lists ``TASK.md``, ``chat.md``, ``tools.md`` and ``resources/`` with its files; a file attached in this
session is marked «new». ROOM INDEX counts the project's index (``chat.index`` on). DROP FILES is a dashed zone:
on Windows a file dropped from Explorer on the chat lands in ``resources/`` (``win_drop``); everywhere a click picks
one (the panel's Attach). Wide, the panel is a column right of the transcript; narrow (the dock), it opens over it.
It shows names only, opens and runs nothing.
"""

from __future__ import annotations

import tkinter as tk

import text_fonts as fonts
from cli_avatars.app import attach_art as look

BG, EDGE, RULE = "#141019", "#3a3140", "#2a2330"
GOLD, INK, MUTED, NEW = look.GOLD, "#e8e0d6", "#8a8096", look.NEW
ZONE, ZONE_LIT = "#1c1622", "#261c2c"
WIDTH = 236
TAGS = {"TASK.md": "brief", "chat.md": "thread", "tools.md": "tools"}
RUNE = ("..x..", ".xXx.", "xX.Xx", ".xXx.", "..x..")


class RoomFiles(tk.Frame):
    """``show(paths, new, stats, drop)``; ``on_attach()`` is the zone's click."""

    def __init__(self, parent, on_attach) -> None:
        super().__init__(parent, bg=BG, width=WIDTH, highlightthickness=1, highlightbackground=EDGE)
        self.on_attach = on_attach
        self.title = fonts.tk_font(self, 9, "bold")
        self.body = fonts.tk_font(self, 9)
        self.small = fonts.tk_font(self, 8)
        self.canvas = tk.Canvas(self, bg=BG, highlightthickness=0, width=WIDTH - 2, height=10)
        self.canvas.pack(fill="both", expand=True)
        self.state: tuple = ([], set(), None, False)
        self.zone: tuple[int, int, int, int] = (0, 0, 0, 0)
        self.rows: list[str] = []
        self._lit = False
        self.canvas.bind("<Configure>", lambda _e: self._draw())
        self.canvas.bind("<Motion>", self._hover)
        self.canvas.bind("<Leave>", lambda _e: self._light(False))
        self.canvas.bind("<Button-1>", self._click)

    def show(self, paths: list[str], new: set[str], stats: dict | None, drop: bool) -> None:
        self.state = (list(paths), set(new), stats, drop)
        self._draw()

    def _draw(self) -> None:
        c = self.canvas
        c.delete("all")
        paths, new, stats, drop = self.state
        width = max(c.winfo_width(), WIDTH - 2)
        y = self._heading(14, "ROOM FILES")
        self.rows = []
        tops = [p for p in paths if "/" not in p]
        res = [p for p in paths if p.startswith("resources/")]
        for path in tops:
            y = self._row(y, path, path, 14, "file", TAGS.get(path, ""), False, width)
        y = self._row(y, "resources/", "resources/", 14, "folder", "", False, width)
        for path in res:
            y = self._row(y, path, path[len("resources/"):], 30, look.kind_of(path), "new" if path in new else "",
                          path in new, width)
        if not res:
            c.create_text(30, y + 2, text="nothing yet", anchor="nw", font=self.small, fill=MUTED)
            y += self.small.metrics("linespace") + 6
        y = self._heading(y + 12, "ROOM INDEX")
        if stats is None:
            lines = ["off · Settings › Chat › Context index"]
        else:
            lines = [f"{stats['docs']} documents · {stats['chunks']} pieces", "updated a few seconds ago",
                     "TASK.md, notes, decisions,", "digests, chat.md and resources/"]
        for line in lines:
            item = c.create_text(14, y, text=line, anchor="nw", font=self.small, fill=MUTED, width=width - 24)
            y = c.bbox(item)[3] + 3
        y = self._heading(y + 12, "DROP FILES")
        tall = 40 + self.title.metrics("linespace") + self.small.metrics("linespace") + 12
        self.zone = (14, y, width - 14, y + tall)
        self._draw_zone(drop)
        c.configure(height=y + tall + 14)

    def _heading(self, y: int, text: str) -> int:
        c = self.canvas
        for row, line in enumerate(RUNE):
            for col, ch in enumerate(line):
                if ch != ".":
                    c.create_rectangle(14 + col * 2, y + 2 + row * 2, 16 + col * 2, y + 4 + row * 2, width=0,
                                       fill=GOLD if ch == "X" else look.GOLD_DIM)
        c.create_text(28, y, text=text, anchor="nw", font=self.title, fill=GOLD)
        return y + self.title.metrics("linespace") + 8

    def _row(self, y: int, path: str, label: str, x: int, kind: str, tag: str, fresh: bool, width: int) -> int:
        c = self.canvas
        pic = look.icon(self, kind, 1, tint=None if kind == "folder" else MUTED)
        c.create_image(x, y + 1, image=pic, anchor="nw")
        room = width - x - 18 - (self.small.measure(tag) + 14 if tag else 8)
        c.create_text(x + 16, y, text=look.fit(self.body, label, max(40, room)), anchor="nw", font=self.body,
                      fill=NEW if fresh else INK)
        if tag:
            c.create_text(width - 12, y + 2, text=tag, anchor="ne", font=self.small, fill=NEW if fresh else MUTED)
        self.rows.append(path)
        return y + self.body.metrics("linespace") + 6

    def _draw_zone(self, drop: bool) -> None:
        c = self.canvas
        c.delete("zone")
        x0, y0, x1, y1 = self.zone
        lit = self._lit
        c.create_rectangle(x0, y0, x1, y1, fill=ZONE_LIT if lit else ZONE, outline=GOLD if lit else look.GOLD_DIM,
                           dash=(4, 3), width=1, tags="zone")
        mid = (x0 + x1) // 2
        clip = look.icon(self, "clip", 2)
        title = "Drop it here" if drop else "Attach a file"
        c.create_image(mid, y0 + 10, image=clip, anchor="n", tags="zone")
        c.create_text(mid, y0 + 36, text=title, anchor="n", font=self.title, fill=INK, tags="zone")
        c.create_text(mid, y0 + 36 + self.title.metrics("linespace") + 2, anchor="n", font=self.small, fill=MUTED,
                      text="copies to resources/" + (" · or click" if drop else ""), tags="zone")

    def _inside(self, event) -> bool:
        x0, y0, x1, y1 = self.zone
        return x0 <= event.x <= x1 and y0 <= event.y <= y1

    def _hover(self, event) -> None:
        self._light(self._inside(event))

    def _light(self, lit: bool) -> None:
        if lit != self._lit:
            self._lit = lit
            self.canvas.config(cursor="hand2" if lit else "")
            self._draw_zone(self.state[3])

    def _click(self, event) -> None:
        if self._inside(event):
            self.on_attach()
