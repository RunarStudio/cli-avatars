"""T2765: a box that never cuts what it holds. Its frame fills the space it gets, stretched like a packed frame,
and grows past it when the content asks more (large fonts, 125–150 % DPI), with a scrollbar then. ``cap`` makes the
box no taller than that, so it stays compact. The wheel scrolls it over any child that has no scroll of its own."""

from __future__ import annotations

import tkinter as tk

_OWN_SCROLL = ("Text", "Canvas", "Listbox", "Entry", "Scrollbar")


class FitScroll:
    def __init__(self, parent, bg: str, edge: str, cap: int = 0):
        self.cap = cap
        self.canvas = tk.Canvas(parent, bg=bg, highlightthickness=0, bd=0, height=cap or 1)
        self.bar = tk.Scrollbar(parent, orient="vertical", command=self.canvas.yview, bg=edge, troughcolor=bg,
                                activebackground=edge, bd=0, highlightthickness=0, elementborderwidth=0, width=10)
        self._holder = tk.Frame(self.canvas, bg=bg)
        self._holder.grid_columnconfigure(0, weight=1)
        self._holder.grid_rowconfigure(0, weight=1)
        self.inner = tk.Frame(self._holder, bg=bg)
        self.inner.grid(row=0, column=0, sticky="nsew")
        self._item = self.canvas.create_window(0, 0, window=self._holder, anchor="nw")
        self.canvas.configure(yscrollcommand=self.bar.set)
        self.tag = f"FitScroll{id(self)}"
        self.canvas.bind_class(self.tag, "<MouseWheel>", lambda e: self._wheel(-1 if e.delta > 0 else 1))
        self.canvas.bind_class(self.tag, "<Button-4>", lambda _e: self._wheel(-1))
        self.canvas.bind_class(self.tag, "<Button-5>", lambda _e: self._wheel(1))
        self.inner.bind("<Configure>", self.fit, add="+")
        self.canvas.bind("<Configure>", self.fit, add="+")
        self.canvas.pack(side="left", fill="both", expand=True)

    def fit(self, _event=None) -> None:
        """The holder is at least the box's height (``minsize``) and follows the content past it, so a change of
        the content's size always reaches here as a ``<Configure>``."""
        need = self.inner.winfo_reqheight()
        if self.cap and int(self.canvas.cget("height")) != min(need, self.cap):
            self.canvas.configure(height=min(need, self.cap))
        width, have = self.canvas.winfo_width(), self.canvas.winfo_height()
        if have < 2:
            return
        if int(self._holder.grid_rowconfigure(0, "minsize")) != have:
            self._holder.grid_rowconfigure(0, minsize=have)
        self.canvas.itemconfigure(self._item, width=width)
        self.canvas.configure(scrollregion=(0, 0, width, max(need, have)))
        if need > have + 1 and not self.bar.winfo_manager():
            self.bar.pack(side="right", fill="y", before=self.canvas)
        elif need <= have + 1 and self.bar.winfo_manager():
            self.bar.pack_forget()
            self.canvas.yview_moveto(0)

    def wheel_on(self, widget) -> None:
        """The wheel scrolls this box over ``widget`` and its children, except those that scroll themselves."""
        if widget.winfo_class() not in _OWN_SCROLL and self.tag not in widget.bindtags():
            widget.bindtags((self.tag, *widget.bindtags()))
        for child in widget.winfo_children():
            self.wheel_on(child)

    def _wheel(self, step: int) -> None:
        if self.bar.winfo_manager():
            self.canvas.yview_scroll(step, "units")
