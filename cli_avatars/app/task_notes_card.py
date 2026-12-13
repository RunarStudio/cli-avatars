"""UI-FORGE part B on the card panel: the task's kept notes, newest last, and a line to add one.

The notes are card data (``Registry.task_note``): they stay when the task is done, archived or closed, and are there
again when it is reopened. Text is shown as text only.
"""

from __future__ import annotations

import tkinter as tk

from chatlog import format_stamp
from cli_avatars.app.pack_card import EDGE, ERR, INK, PARCH, SOFT, WINE, _entry, button

TITLE = "Kept notes"
HINT = "kept after the task closes"
EMPTY = "No notes yet."


class NotesSection:
    """Built inside the card panel's sheet; ``fill(card)`` after any card change."""

    def __init__(self, panel) -> None:
        sheet = panel.sheet
        self._panel = panel
        self._sig: tuple | None = None
        head = tk.Frame(sheet, bg=PARCH)
        head.pack(fill="x", padx=8, pady=(6, 0))
        tk.Label(head, text=TITLE, bg=PARCH, fg=WINE, font="DungeonTitle", anchor="w").pack(side="left")
        tk.Label(head, text=HINT, bg=PARCH, fg=SOFT, font="DungeonBubble", anchor="e").pack(side="right", padx=(8, 0))
        self.list = tk.Label(sheet, text=EMPTY, bg=PARCH, fg=INK, font="DungeonText", anchor="nw", justify="left",
                             wraplength=300, highlightthickness=1, highlightbackground=EDGE)
        self.list.pack(fill="x", padx=8, pady=(2, 0))
        row = tk.Frame(sheet, bg=PARCH)
        row.pack(fill="x", padx=8, pady=(4, 0))
        self.entry = _entry(row, 22)
        self.add = button(row, "+ Note", self._add)
        self.add.pack(side="right", padx=(4, 0))
        self.entry.pack(side="left", fill="x", expand=True)
        self.entry.bind("<Return>", lambda _e: self._add())
        error = tk.Label(sheet, text="", bg=PARCH, fg=ERR, font="DungeonBubble", anchor="w", justify="left",
                         wraplength=300)
        error.anchor_widget = row
        panel.errors["notes"] = error

    def fill(self, card: dict) -> None:
        notes = card.get("notes") or []
        sig = tuple((n["ts"], n["text"]) for n in notes)
        if sig == self._sig:
            return
        self._sig = sig
        lines = [f"{format_stamp(n['ts'])} · {n['text']}" for n in notes]
        self.list.config(text="\n".join(lines) or EMPTY)

    def shown(self) -> str:
        return str(self.list.cget("text"))

    def _add(self) -> None:
        if self._panel._do("note", self.entry.get()):
            self.entry.delete(0, "end")
