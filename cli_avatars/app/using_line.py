"""CHAT-COMPOSER.3: the «using: …» line over the composer, what the last message carried, read only.

One discreet strip: a gold rune, ``using:``, the sources joined by dots (cut to the width) and ``details ▾``. A click
opens the detail as a panel rising over the transcript, so the composer never moves: each piece's source, kind,
matched terms and size (a table, or two lines per piece when narrow), then the total against the budget and what was
left out as already sent. It renders a ``using_changed`` event (``chat_context.using``) and nothing else;
it sends, marks and starts nothing. CHAT-DIGEST.6: the thread digest's row shows the digest itself.
"""

from __future__ import annotations

import tkinter as tk

import text_fonts as fonts

GOLD, GOLD_DIM, INK, MUTED, RULE = "#e8b04a", "#a88440", "#cfc4d8", "#8a8096", "#3a3140"
PANEL, PANEL_EDGE, TERM_INK = "#14101a", "#4a3f50", "#f0c060"
HEIGHT = 22
MAX_ROWS = 6
NARROW = 560
RUNE = ("..x..", ".xXx.", "xX.Xx", ".xXx.", "..x..")


def size(chars: int) -> str:
    return f"{chars / 1000:.1f} k".replace(".0 k", " k") if chars >= 1000 else f"{chars} ch"


class UsingLine(tk.Frame):
    """``show(event)`` (``None`` hides it), ``toggle()``; ``opened`` and ``event`` for probes."""

    def __init__(self, parent) -> None:
        bg = parent.cget("bg")
        super().__init__(parent, bg=bg)
        self.event: dict | None = None
        self.opened = False
        self.small = fonts.tk_font(self, 8)
        self.bold = fonts.tk_font(self, 8, "bold")
        self.strip = tk.Canvas(self, height=HEIGHT, bg=bg, highlightthickness=0, cursor="hand2")
        self.strip.pack(fill="x")
        self.detail = tk.Frame(self.winfo_toplevel(), bg=PANEL, highlightthickness=1, highlightbackground=PANEL_EDGE)
        self.strip.bind("<Configure>", lambda _e: self._draw())
        self.strip.bind("<Button-1>", lambda _e: self.toggle())
        self.strip.bind("<Enter>", lambda _e: self._hover(True))
        self.strip.bind("<Leave>", lambda _e: self._hover(False))

    def show(self, event: dict | None) -> None:
        self.event = event
        if event is None:
            self.opened = False
            self.detail.place_forget()
        self._draw()
        if self.opened:
            self._fill()

    def toggle(self) -> None:
        if self.event is None:
            return
        self.opened = not self.opened
        if self.opened:
            self._fill()
            self.detail.place(in_=self, x=0, y=0, relwidth=1.0, anchor="sw")
            self.detail.lift()
        else:
            self.detail.place_forget()
        self._draw()

    def labels(self) -> str:
        return " · ".join(self.event["line"]) if self.event else ""

    def _draw(self) -> None:
        c = self.strip
        c.delete("all")
        if self.event is None:
            return
        width = max(c.winfo_width(), 200)
        mid = HEIGHT // 2
        c.create_line(0, 1, width, 1, fill=RULE)
        for y, row in enumerate(RUNE):
            for x, bit in enumerate(row):
                if bit != ".":
                    px, py = 2 + x * 2, mid - 5 + y * 2
                    c.create_rectangle(px, py, px + 1, py + 1, width=0, fill=GOLD if bit == "X" else GOLD_DIM)
        head = c.create_text(16, mid + 1, text="using:", anchor="w", font=self.bold, fill=GOLD)
        more = c.create_text(width - 4, mid + 1, text="hide ▴" if self.opened else "details ▾", anchor="e",
                             font=self.small, fill=GOLD_DIM, tags=("more",))
        left, right = c.bbox(head)[2] + 8, c.bbox(more)[0] - 12
        text = self.labels()
        while text and self.small.measure(text) > right - left:
            text = text[:-2].rstrip(" ·") + "…" if len(text) > 2 else ""
        c.create_text(left, mid + 1, text=text, anchor="w", font=self.small, fill=INK, tags=("labels",))

    def _hover(self, on: bool) -> None:
        self.strip.itemconfig("more", fill=GOLD if on else GOLD_DIM)

    def _fill(self) -> None:
        for child in self.detail.winfo_children():
            child.destroy()
        event = self.event or {}
        tk.Frame(self.detail, bg=GOLD, width=2).pack(side="left", fill="y")
        body = tk.Frame(self.detail, bg=PANEL)
        body.pack(side="left", fill="both", expand=True, padx=(8, 8), pady=(5, 6))
        narrow = self.winfo_width() < NARROW
        body.grid_columnconfigure(0 if narrow else 2, weight=1)
        heads = ("source", "size") if narrow else ("source", "kind", "matched terms", "size")
        for col, title in enumerate(heads):
            self._cell(body, fonts.caps(title), MUTED, 0, col, col == len(heads) - 1).grid_configure(pady=(0, 2))
        items = event.get("items") or []
        for n, item in enumerate(items[:MAX_ROWS]):
            terms = ", ".join(item["terms"]) or item.get("text") or "always in"
            ink = TERM_INK if item["terms"] else INK if item.get("text") else MUTED
            if narrow:
                self._cell(body, item["source"], INK, 1 + 2 * n, 0)
                self._cell(body, size(item["chars"]), MUTED, 1 + 2 * n, 1, True)
                self._cell(body, f"{item['kind']} · {terms}", ink, 2 + 2 * n, 0).grid_configure(columnspan=2,
                                                                                               pady=(0, 3))
                continue
            for col, (text, tint) in enumerate(((item["source"], INK), (item["kind"], MUTED), (terms, ink),
                                                (size(item["chars"]), MUTED))):
                self._cell(body, text, tint, 1 + n, col, col == 3)
        if len(items) > MAX_ROWS:
            self._cell(body, f"… {len(items) - MAX_ROWS} more", MUTED, 2 * MAX_ROWS + 1, 0)
        foot = f"{event.get('chars', 0):,} of {event.get('budget', 0):,} characters"
        if event.get("skipped"):
            foot += f" · {event['skipped']} already sent in this session, left out"
        foot += " · " + ("FTS5" if event.get("fts") else "simple search")
        line = tk.Frame(body, bg=PANEL)
        line.grid(row=2 * MAX_ROWS + 2, column=0, columnspan=4, sticky="we", pady=(4, 0))
        tk.Label(line, text=foot, bg=PANEL, fg=MUTED, font=self.small, anchor="w", justify="left",
                 wraplength=max(160, self.winfo_width() - 110)).pack(side="left")
        tk.Label(line, text="read only", bg=PANEL, fg=GOLD_DIM, font=self.small).pack(side="right")

    def _cell(self, body, text: str, ink: str, row: int, col: int, right: bool = False) -> tk.Label:
        wrap = max(160, self.winfo_width() - 60 if self.winfo_width() < NARROW else self.winfo_width() // 2)
        label = tk.Label(body, text=text, bg=PANEL, fg=ink, font=self.small, anchor="w", justify="left",
                         wraplength=wrap)
        label.grid(row=row, column=col, sticky="e" if right else "w", padx=(0, 0 if right else 12))
        return label
