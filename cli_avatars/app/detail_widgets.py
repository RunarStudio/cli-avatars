"""The detail panel's small widgets and colours: buttons, text boxes, entries with a hint (split from
``detail_panel`` at T2767)."""

from __future__ import annotations

import tkinter as tk

BG, BAR, ROW, EDGE = "#141018", "#111018", "#1c1726", "#3a3348"
INK, DIM, GOLD, WARN = "#e8e6f4", "#9a98b8", "#ffcf4a", "#ff9a7a"


def struck():
    """``DungeonText`` struck through, for a ticked item."""
    import tkinter.font as tkfont

    try:
        font = tkfont.nametofont("DungeonText").copy()
    except tk.TclError:
        return "DungeonText"
    font.configure(overstrike=1)
    return font


def clock() -> str:
    import time

    return time.strftime("%H:%M")


def button(parent, text: str, command) -> tk.Button:
    return tk.Button(parent, text=text, command=command, bg="#1f1a2b", fg=INK, activebackground="#2a2438",
                     activeforeground="#ffffff", relief="flat", bd=0, padx=10, pady=3, cursor="hand2",
                     font="DungeonText", highlightthickness=1, highlightbackground=EDGE)


def text_box(parent, **extra) -> tk.Text:
    return tk.Text(parent, bg=ROW, fg=INK, relief="flat", wrap="word", font="DungeonText", padx=8, pady=6,
                   spacing1=1, spacing2=1, spacing3=1, highlightthickness=1, highlightbackground=EDGE, **extra)


class _Entry(tk.Entry):
    """An entry with a dim hint while it is empty and unfocused; ``get`` never returns the hint."""

    def __init__(self, parent, hint: str):
        super().__init__(parent, bg=ROW, fg=INK, insertbackground=INK, relief="flat", font="DungeonText",
                         highlightthickness=1, highlightbackground=EDGE)
        self._hint, self._showing = hint, False
        self.bind("<FocusIn>", self._hide, add="+")
        self.bind("<FocusOut>", self._show, add="+")
        self._show()

    def _show(self, _event=None) -> None:
        if not super().get():
            self._showing = True
            super().insert(0, self._hint)
            self.config(fg=DIM)

    def _hide(self, _event=None) -> None:
        if self._showing:
            self._showing = False
            super().delete(0, "end")
            self.config(fg=INK)

    def get(self) -> str:
        return "" if self._showing else super().get()

    def insert(self, index, text) -> None:
        if self._showing and text != self._hint:
            self._hide()
        super().insert(index, text)

    def delete(self, first, last=None) -> None:
        super().delete(first, last)
        if self.focus_get() is not self:
            self._show()


def entry(parent, hint: str = "") -> _Entry:
    return _Entry(parent, hint)
