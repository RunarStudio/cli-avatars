"""CHAT-BUBBLES.2: the task chat as bubbles on one Canvas; it renders ``ChatViewModel`` events and nothing else.

Owner bubbles sit right in maroon and gold, a CLI's left in dark grey with its colour on the name, the stripe and
the portrait; each shows its time. The streaming bubble says "writing…" and carries Stop (``on_stop``, the pane's
own stop path). History is drawn newest first, upward, a few bubbles per Tk tick within ``BUDGET_MS``, so a chat of
500 messages shows its end at once and never freezes the window; ``longest_ms`` keeps the longest tick.
A right click on a bubble copies its text. Text is shown as data, never run.
CHAT-ATTACH.4: an ``attached`` event is your bubble holding the file's card, «saved in resources/» (``attach_art``).
"""

from __future__ import annotations

import time
import tkinter as tk

import text_fonts as fonts
from cli_avatars.app import attach_art
from cli_avatars.app import bubble_art as art

BUDGET_MS = 8.0
GAP = 12
MARGIN = 10
PAD = 12
SIDE = 10 * art.PX
MAX_W = 680
BLINK_MS = 420
WHEEL = 3


class BubbleView(tk.Frame):
    """``apply(event)`` for live events, ``load(chunks)`` for history, ``clear()``; Stop calls ``on_stop()``."""

    def __init__(self, parent, on_stop) -> None:
        super().__init__(parent, bg=art.BG)
        self.on_stop = on_stop
        self.canvas = tk.Canvas(self, bg=art.BG, highlightthickness=0, yscrollincrement=20, height=1)
        bar = tk.Scrollbar(self, orient="vertical", command=self.scroll, width=10, bg=art.BG,
                           troughcolor="#0f0c13", activebackground="#4a3f50", relief="flat", highlightthickness=0)
        self.canvas.configure(yscrollcommand=bar.set)
        bar.pack(side="right", fill="y")
        self.canvas.pack(side="left", fill="both", expand=True)
        self.body = fonts.tk_font(self, 10)
        self.head = fonts.tk_font(self, 9, "bold")
        self.small = fonts.tk_font(self, 8)
        self.longest_ms = 0.0
        self._messages: dict[str, dict] = {}
        self._order: list[str] = []
        self._spots: dict[str, list[int]] = {}
        self._queue: list[str] = []
        self._top = self._bottom = 0
        self._width = 0
        self._pumping = False
        self._resize_job = None
        self._blink = 0
        self._follow = True
        self.canvas.bind("<Configure>", self._on_resize)
        for seq in ("<MouseWheel>", "<Button-4>", "<Button-5>"):
            self.canvas.bind(seq, self._wheel)
        self.after(BLINK_MS, self._tick)

    def clear(self) -> None:
        self.canvas.delete("all")
        self._messages.clear()
        self._order.clear()
        self._spots.clear()
        self._queue.clear()
        self._top = self._bottom = 0
        self._region(stick=True)

    def load(self, chunks: list[list[dict]]) -> None:
        """History, oldest first in chunks; drawn from the newest one up, in slices of the Tk loop."""
        messages = [_card(m) for chunk in chunks for m in chunk]
        for message in messages:
            self._messages[message["id"]] = message
        self._order[:0] = [m["id"] for m in messages]
        self._queue.extend(m["id"] for m in reversed(messages))
        self._start_pump()

    def apply(self, event: dict | None) -> None:
        if not event:
            return
        event = _card(event)
        kind, ident = event.get("type"), event.get("id")
        if kind == "message":
            self._messages[ident] = dict(event, parts=list(event["parts"]))
            self._order.append(ident)
            stick = self._stuck()
            self._spots[ident] = [self._bottom, self._draw(self._messages[ident], self._bottom)]
            self._bottom += self._spots[ident][1]
            self._region(stick=stick or event.get("role") in ("owner", "attach"))
        elif kind == "delta" and ident in self._messages:
            self._messages[ident]["parts"].append(event["part"])
            self._redraw(ident)
        elif kind == "done" and ident in self._messages:
            self._messages[ident].update(streaming=False, outcome=event["outcome"], notes=event.get("notes") or [])
            self._redraw(ident)

    def pending(self) -> int:
        return len(self._queue)

    def text_of(self, ident: str) -> str:
        return "\n".join(p["text"] for p in self._messages.get(ident, {}).get("parts", []) if p["text"])

    def _start_pump(self) -> None:
        if not self._pumping:
            self._pumping = True
            self.after(1, self._pump)

    def _pump(self) -> None:
        start = time.perf_counter()
        stick, view_top = self._stuck(), self.canvas.canvasy(0)
        while self._queue and (time.perf_counter() - start) * 1000 < BUDGET_MS:
            ident = self._queue.pop(0)
            if ident not in self._messages:
                continue
            height = self._draw(self._messages[ident], 0)
            self._top -= height
            self.canvas.move(ident, 0, self._top)
            self._spots[ident] = [self._top, height]
        self._region(stick=stick, keep=view_top)
        self.longest_ms = max(self.longest_ms, (time.perf_counter() - start) * 1000)
        if self._queue:
            self.after(1, self._pump)
        else:
            self._pumping = False

    def _redraw(self, ident: str) -> None:
        if ident not in self._spots:
            return
        stick = self._stuck()
        top, old = self._spots[ident]
        self.canvas.delete(ident)
        height = self._draw(self._messages[ident], top)
        self._spots[ident][1] = height
        if height != old:
            for other, spot in self._spots.items():
                if other != ident and spot[0] > top:
                    spot[0] += height - old
                    self.canvas.move(other, 0, height - old)
            self._bottom += height - old
        self._region(stick=stick)

    def _draw(self, message: dict, top: int) -> int:
        """One bubble with its top at ``top``; returns its height with the gap below."""
        width = max(self._width or self.canvas.winfo_width(), 160)
        ident, role = message["id"], message["role"]
        if role == "app":
            return self._draw_note(message, top, width)
        if role == "attach":
            return attach_art.draw_card(self, message, top, width, MARGIN, PAD, SIDE, GAP)
        owner = role == "owner"
        look = art.OWNER if owner else art.CLI
        tags = (ident, "bubble")
        limit = min(MAX_W, width - 2 * MARGIN - SIDE - 8 - (28 if width > 480 else 6))
        inner = self._fit(message, limit - 2 * PAD)
        box_w = inner + 2 * PAD
        x0 = width - MARGIN - SIDE - 8 - box_w if owner else MARGIN + SIDE + 8
        y = top + PAD - 2
        c = self.canvas
        name = c.create_text(x0 + PAD, y, text=message["who"], anchor="nw", font=self.head,
                             fill=look["name"] if owner else message["color"], tags=tags)
        after = c.bbox(name)[2] + 8
        clock = c.create_text(after, y + 1, text=message.get("clock", ""), anchor="nw", font=self.small,
                              fill=look["clock"], tags=tags)
        y = c.bbox(name)[3] + 6
        if message.get("streaming"):
            stop = self._stop_button(ident, x0 + box_w - PAD, top + PAD - 4)
            dots = c.create_text(c.bbox(clock)[2] + 8, c.bbox(clock)[1], text="writing" + "." * (1 + self._blink % 3),
                                 anchor="nw", font=self.small, fill=art.OK_INK, tags=(*tags, f"{ident}-dots"))
            if c.bbox(dots)[2] > stop - 6:
                c.coords(dots, x0 + PAD, y - 2)
                y = c.bbox(dots)[3] + 4
        for part in message["parts"] + self._footer(message):
            if not part["text"]:
                continue
            kind = part["kind"]
            text = ("▸ " + part["text"]) if kind == "tool" else part["text"]
            font = self.body if kind == "speech" else self.small
            ink = {"speech": look["ink"], "tool": art.TOOL_INK, "ok": art.OK_INK, "error": art.ERR_INK,
                   "stopped": art.STOP_INK}.get(kind, art.TOOL_INK)
            item = c.create_text(x0 + PAD, y, text=text, anchor="nw", width=inner, font=font, fill=ink, tags=tags)
            y = c.bbox(item)[3] + 4
        if message.get("streaming") and not any(p["text"] for p in message["parts"]):
            c.create_text(x0 + PAD, y, text="…", anchor="nw", font=self.body, fill=look["ink"], tags=tags)
            y += self.body.metrics("linespace") + 4
        bottom = y + PAD - 6
        plate = art.frame(c, (x0, top, x0 + box_w, bottom), look, "" if owner else message["color"], tags)
        c.tag_lower(plate[-1], name)
        for item in plate[:-1]:
            c.tag_lower(item, plate[-1])
        side_x = width - MARGIN - SIDE if owner else MARGIN
        c.create_image(side_x, top + 2, image=art.portrait(self, role, message["color"]), anchor="nw", tags=tags)
        c.tag_bind(ident, "<Button-3>", lambda _e, i=ident: self._copy(i))
        return bottom - top + GAP

    def _draw_note(self, message: dict, top: int, width: int) -> int:
        """An app line: small, centred between two rules, no plate."""
        c, tags = self.canvas, (message["id"], "bubble")
        text = " ".join(p["text"] for p in message["parts"])
        ink = art.ERR_INK if any(p["kind"] == "error" for p in message["parts"]) else art.APP_INK
        item = c.create_text(width // 2, top + 4, text=text, anchor="n", font=self.small, fill=ink,
                             width=width - 2 * MARGIN - 80, justify="center", tags=tags)
        x0, _y0, x1, y1 = c.bbox(item)
        mid = top + 4 + self.small.metrics("linespace") // 2
        for a, b in ((MARGIN + 20, x0 - 8), (x1 + 8, width - MARGIN - 20)):
            if b - a > 8:
                c.create_line(a, mid, b, mid, fill="#3a3140", tags=tags)
        return y1 - top + GAP

    def _fit(self, message: dict, limit: int) -> int:
        """The text width: the longest line, within ``limit``; a streaming bubble takes the full width."""
        if message.get("streaming"):
            return limit
        widest = self.head.measure(message["who"]) + self.small.measure(" 00:00 ") + 16
        for part in message["parts"] + self._footer(message):
            font = self.body if part["kind"] == "speech" else self.small
            for line in part["text"].split("\n")[:60]:
                widest = max(widest, font.measure(line[:400]) + (font.measure("▸ ") if part["kind"] == "tool" else 0))
                if widest >= limit:
                    return limit
        return max(80, min(limit, widest + 2))

    @staticmethod
    def _footer(message: dict) -> list[dict]:
        out = [{"kind": "ok" if "refused" not in n else "error", "text": "✓ " + n} for n in message.get("notes", [])]
        outcome = message.get("outcome")
        if outcome and outcome != "ok":
            out.append({"kind": "stopped" if outcome == "stopped" else "error", "text": f"[{outcome}]"})
        return out

    def _stop_button(self, ident: str, right: int, y: int) -> int:
        c, tag = self.canvas, f"{ident}-stop"
        label = c.create_text(right - 10, y + 3, text="Stop", anchor="ne", font=self.small, fill=art.OWNER["ink"],
                              tags=(ident, "bubble", tag))
        x0, y0, x1, y1 = c.bbox(label)
        box = c.create_rectangle(x0 - 9, y0 - 3, x1 + 9, y1 + 3, fill=art.STOP_FILL, outline=art.STOP_EDGE,
                                 tags=(ident, "bubble", tag, f"{ident}-stopbox"))
        c.tag_lower(box, label)
        c.tag_bind(tag, "<Enter>", lambda _e: (c.itemconfig(box, fill=art.STOP_HOVER), c.config(cursor="hand2")))
        c.tag_bind(tag, "<Leave>", lambda _e: (c.itemconfig(box, fill=art.STOP_FILL), c.config(cursor="")))
        c.tag_bind(tag, "<Button-1>", lambda _e: self._stop(ident, label))
        return x0 - 9

    def _stop(self, ident: str, label: int) -> None:
        self.canvas.itemconfig(label, text="Stopping…")
        self.canvas.config(cursor="")
        self.on_stop()

    def _copy(self, ident: str) -> None:
        try:
            self.clipboard_clear()
            self.clipboard_append(self.text_of(ident))
        except tk.TclError:
            return

    def _tick(self) -> None:
        """The streaming bubble's dots and its edge breathe; nothing else repaints."""
        self._blink += 1
        for ident in [i for i in self._order[-4:] if self._messages[i].get("streaming")]:
            if ident in self._spots:
                self.canvas.itemconfig(f"{ident}-dots", text="writing" + "." * (1 + self._blink % 3))
        try:
            self.after(BLINK_MS, self._tick)
        except tk.TclError:
            return

    def scroll(self, *args) -> None:
        """The scrollbar's (and a reader's) move: the view follows new bubbles again only once back at the end."""
        self.canvas.yview(*args)
        self._follow = self.canvas.yview()[1] >= 0.999

    def _stuck(self) -> bool:
        return self._follow

    def _region(self, stick: bool, keep: float | None = None) -> None:
        """The scroll region over every bubble; the view stays at the end, else where it was."""
        keep = self.canvas.canvasy(0) if keep is None else keep
        height = max(self.canvas.winfo_height(), 1)
        top = min(self._top, self._bottom - height)
        self.canvas.configure(scrollregion=(0, top, max(self._width, 1), self._bottom))
        span = max(self._bottom - top, 1)
        self._follow = stick
        if stick:
            self.canvas.yview_moveto(1.0)
        else:
            self.canvas.yview_moveto((keep - top) / span)

    def _wheel(self, event) -> None:
        step = -1 if getattr(event, "num", 0) == 4 or getattr(event, "delta", 0) > 0 else 1
        self.scroll("scroll", step * WHEEL, "units")

    def _on_resize(self, event) -> None:
        if event.width == self._width:
            self._region(stick=self._follow)
            return
        first = not self._width
        self._width = event.width
        if first:
            self._relayout()
            return
        if self._resize_job is not None:
            self.after_cancel(self._resize_job)
        self._resize_job = self.after(120, self._relayout)

    def _relayout(self) -> None:
        """Every bubble again at the new width, newest first, in the same slices as a load."""
        self._resize_job = None
        self.canvas.delete("all")
        self._spots.clear()
        self._top = self._bottom = 0
        self._queue = list(reversed(self._order))
        self._region(stick=True)
        self._start_pump()


def _card(event: dict) -> dict:
    """An ``attached`` event as a message the view stacks like the others."""
    if event.get("type") != "attached":
        return event
    text = f"{event['name']} · saved in {event.get('where', 'resources/')}"
    return {**event, "type": "message", "role": "attach", "parts": [{"kind": "note", "text": text}]}
