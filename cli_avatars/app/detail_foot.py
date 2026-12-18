"""T2767: the detail panel's foot, always in view under the scrolled content: the woken AI's state and the Wake row.

Waking is the last step, after the data, notes and points, so the Wake row sits at the very bottom. Above it, while an
AI holds, is linked to or wrote on the task (``agent_live``): who and what it is doing (a pulsing light while it works
or waits for you), when it last moved, its last question or summary and the files it changed. When it waits for you a
box answers it right there (``on_answer``), the same entry the Intercambio tab writes. ``ArchiveButton`` asks once
before ``on_archive``.
"""

from __future__ import annotations

import tkinter as tk

from cli_avatars.app import agent_live
from cli_avatars.app.detail_widgets import BG, DIM, EDGE, GOLD, INK, ROW, button, entry
from cli_avatars.app.wake_row import GLOW, WakeRow

PULSE_MS = 420
CALM = "#8fbfa0"
WORDS = {agent_live.WORKING: "trabajando en la tarea", agent_live.DONE: "tarea cerrada",
         agent_live.LINKED: "despierta, sin noticias todavía"}
ASKED = {"Pregunta": "te pregunta · Te toca", "Handover": "te devuelve la tarea · Te toca"}


class Foot:
    def __init__(self, parent, on_wake, minutes: int, on_answer):
        self.frame = tk.Frame(parent, bg=BG)
        self._on_answer = on_answer
        self._job, self._tick, self._color = None, 0, DIM
        tk.Frame(self.frame, bg=EDGE, height=1).pack(fill="x")
        self.live = tk.Frame(self.frame, bg=BG)
        line = tk.Frame(self.live, bg=BG)
        line.pack(fill="x", padx=12, pady=(6, 0))
        self.dot = tk.Canvas(line, width=12, height=12, bg=BG, highlightthickness=0, bd=0)
        self.dot.pack(side="left", padx=(0, 6))
        self._light = self.dot.create_oval(2, 2, 10, 10, fill=DIM, outline="")
        self.head = tk.Label(line, text="", bg=BG, fg=INK, font="DungeonTitle", anchor="w")
        self.head.pack(side="left")
        self.when = tk.Label(line, text="", bg=BG, fg=DIM, font="DungeonText", anchor="e")
        self.when.pack(side="right")
        self.quote = tk.Frame(self.live, bg=ROW)
        self._bar = tk.Frame(self.quote, bg=GOLD, width=3)
        self._bar.pack(side="left", fill="y")
        self.words = tk.Label(self.quote, text="", bg=ROW, fg=INK, font="DungeonText", anchor="w", justify="left",
                              wraplength=480)
        self.words.pack(side="left", fill="x", expand=True, padx=8, pady=5)
        self.changed = tk.Label(self.live, text="", bg=BG, fg=DIM, font="DungeonText", anchor="w", justify="left",
                                wraplength=500)
        self.reply = tk.Frame(self.live, bg=BG)
        self.answer = entry(self.reply, "Tu respuesta…")
        self.answer.pack(side="left", fill="x", expand=True)
        self.answer.bind("<Return>", lambda _e: self._send())
        button(self.reply, "Responder", self._send).pack(side="left", padx=(6, 0))
        self.wake = WakeRow(self.frame, BG, INK, DIM, on_wake, minutes)
        self.wake.frame.pack(side="bottom", fill="x", pady=(6, 6))
        self.state = None

    def show(self, live: agent_live.Live | None, now: float) -> None:
        """The AI's state, or nothing while no AI is on the task."""
        self.state = live.state if live else None
        if live is None:
            self.live.pack_forget()
            self._stop()
            return
        asking = live.state == agent_live.ASKING
        self._color = GOLD if asking else GLOW.get(live.who.lower(), INK) if live.state == agent_live.WORKING \
            else CALM if live.state == agent_live.DONE else DIM
        word = ASKED.get(live.kind, "te escribió · Te toca") if asking else WORDS[live.state]
        if live.state == agent_live.DONE and live.kind == "Archivada":
            word = "tarea archivada"
        self.head.config(text=f"{live.who} · {word}", fg=self._color)
        self.when.config(text=agent_live.ago(live.at, now))
        self.words.config(text=live.text)
        self._bar.config(bg=self._color)
        self.changed.config(text="Cambió: " + ", ".join(live.changed) if live.changed else "")
        for widget in (self.quote, self.changed, self.reply):
            widget.pack_forget()
        for widget, on, pady in ((self.quote, live.text, (4, 0)), (self.changed, live.changed, (3, 0)),
                                 (self.reply, asking, (6, 0))):
            if on:
                widget.pack(fill="x", padx=12, pady=pady)
        if not self.live.winfo_manager():
            self.live.pack(fill="x", before=self.wake.frame)
        if live.state in (agent_live.WORKING, agent_live.ASKING):
            if self._job is None:
                self._pulse()
        else:
            self._stop()
            self.dot.itemconfigure(self._light, fill=self._color)

    def _send(self) -> None:
        text = self.answer.get().strip()
        if text and self._on_answer(text):
            self.answer.delete(0, "end")

    def _pulse(self) -> None:
        self._tick += 1
        self.dot.itemconfigure(self._light, fill=self._color if self._tick % 2 else BG,
                               outline=self._color)
        try:
            self._job = self.frame.after(PULSE_MS, self._pulse)
        except tk.TclError:
            self._job = None

    def _stop(self) -> None:
        if self._job is not None:
            try:
                self.frame.after_cancel(self._job)
            except tk.TclError:
                pass
            self._job = None


class ArchiveButton:
    """«Archivar», then «¿Archivar la tarea? Sí · No» in its place; Sí runs ``on_archive``."""

    def __init__(self, parent, on_archive):
        self.frame = tk.Frame(parent, bg=parent.cget("bg"))
        self._on_archive = on_archive
        self.ask = button(self.frame, "Archivar", self.confirm)
        self.ask.pack(side="left")
        self.sure = tk.Frame(self.frame, bg=parent.cget("bg"))
        tk.Label(self.sure, text="¿Archivar la tarea?", bg=parent.cget("bg"), fg=GOLD,
                 font="DungeonText").pack(side="left", padx=(0, 6))
        button(self.sure, "Sí", self._yes).pack(side="left")
        button(self.sure, "No", self.reset).pack(side="left", padx=(4, 0))

    def confirm(self) -> None:
        self.ask.pack_forget()
        self.sure.pack(side="left")

    def reset(self) -> None:
        self.sure.pack_forget()
        if not self.ask.winfo_manager():
            self.ask.pack(side="left")

    def _yes(self) -> None:
        self.reset()
        self._on_archive()

