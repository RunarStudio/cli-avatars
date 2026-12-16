"""CHAT-COMPOSER.3: the chat's composer, a gold-edged multiline box while a redesign flag is on (dev's look while off).

Enter (or the Send click) calls ``on_send``, the window's one Enter handler; Shift+Enter breaks the line; no other
key sends (``chat_context.composer.action``). The box grows with its lines up to ``MAX_ROWS`` and shows the hint
under it. It speaks the ``tk.Entry`` calls the window and its probes use: ``get()``, ``delete(0, "end")``,
``insert(0, text)``. Its text is never run. CHAT-ATTACH.4: ``keyhook(event)``, when set, sees Enter first (the
``@`` list picks with it while open).
"""

from __future__ import annotations

import tkinter as tk

import text_fonts as fonts
from chat_context import composer

FIELD, INK, CARET = "#12121f", "#e8e6f4", "#e8e6f4"
PLATE, EDGE, EDGE_LIT = "#1b1620", "#7a5a22", "#e8b04a"
HINT_INK, PLACE_INK = "#8a8096", "#6f6680"


class ComposerBox(tk.Frame):
    """``on_send(event)`` on Enter; ``multiline()`` reads the flag; ``hint_host`` holds the hint line."""

    def __init__(self, parent, on_send, multiline, hint_host) -> None:
        super().__init__(parent, bg=FIELD)
        self.on_send, self.multiline = on_send, multiline
        self._on = None
        self.keyhook = None
        self.text = tk.Text(self, height=1, width=1, bg=FIELD, fg=INK, insertbackground=CARET, relief="flat",
                            wrap="word", font=fonts.face(10), highlightthickness=0, borderwidth=0, undo=True, padx=4,
                            pady=4)
        self.text.pack(fill="both", expand=True, padx=0, pady=0)
        self.placeholder = tk.Label(self.text, text=composer.PLACEHOLDER, bg=PLATE, fg=PLACE_INK,
                                    font=fonts.face(10), cursor="xterm")
        self.placeholder.bind("<Button-1>", lambda _e: self.text.focus_set())
        self.hint = tk.Label(hint_host, text=composer.HINT, bg=hint_host.cget("bg"), fg=HINT_INK,
                             font=fonts.face(8), anchor="w", justify="left")
        for key in composer.ENTER:
            self.text.bind(f"<{key}>", self._key)
        self.text.bind("<KeyRelease>", lambda _e: self._fit())
        self.text.bind("<Configure>", lambda _e: self._fit())
        self.hint.bind("<Configure>", lambda e: self.hint.config(wraplength=max(120, e.width - 4)))
        self.text.bind("<<Paste>>", lambda _e: self.after_idle(self._fit))
        self.text.bind("<FocusIn>", lambda _e: self._edge(True))
        self.text.bind("<FocusOut>", lambda _e: self._edge(False))
        self.refresh()

    def refresh(self) -> None:
        """Apply the flag: the plate, the edge, the hint and the height."""
        on = bool(self.multiline())
        if on != self._on:
            self._on = on
            self.config(bg=EDGE if on else FIELD, padx=2 if on else 0, pady=2 if on else 0)
            self.text.config(bg=PLATE if on else FIELD, padx=10 if on else 4, pady=7 if on else 4,
                             spacing1=1 if on else 0, spacing3=1 if on else 0)
            if on:
                self.hint.pack(fill="x", pady=(3, 0), after=self.master)
            else:
                self.hint.pack_forget()
            self._edge(self.focus_get() is self.text)
        self._fit()

    def _key(self, event):
        if self.keyhook is not None and self.keyhook(event):
            return "break"
        what = composer.action(event.keysym, event.state, bool(self._on))
        if what == "newline":
            self.text.insert("insert", "\n")
            self.text.see("insert")
            self._fit()
        elif what == "send":
            self.on_send(event)
            self._fit()
        return "break"

    def _fit(self) -> None:
        text = self.get()
        rows = composer.rows(text, bool(self._on))
        if self._on:
            try:
                shown = int(self.text.count("1.0", "end-1c", "displaylines")[0]) + 1
            except (tk.TclError, TypeError):
                shown = rows
            rows = max(rows, min(composer.MAX_ROWS, shown))
        if int(self.text.cget("height")) != rows:
            self.text.config(height=rows)
        if self._on and not text:
            self.placeholder.place(x=8, y=6)
        else:
            self.placeholder.place_forget()

    def _edge(self, lit: bool) -> None:
        if self._on:
            self.config(bg=EDGE_LIT if lit else EDGE)

    # tk.Entry's calls, as the window and the probes make them
    def get(self) -> str:
        return self.text.get("1.0", "end-1c")

    def delete(self, first=0, last=None) -> None:
        self.text.delete(_index(first), "end" if last is None else _index(last))
        self._fit()

    def insert(self, index, text: str) -> None:
        self.text.insert(_index(index), text)
        self._fit()

    def focus_set(self) -> None:
        self.text.focus_set()


def _index(at) -> str:
    """An Entry index (``0``, ``n``, ``"end"``) as a Text index."""
    if isinstance(at, int):
        return f"1.0+{at}c"
    return "end-1c" if at == "end" else str(at)
