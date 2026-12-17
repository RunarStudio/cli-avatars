"""MVP.4: the three Wake buttons in the detail panel (Claude, Cursor, Grok) and their animations, at 2x.

A button breathes its idle loop, lights on hover, sinks on press. ``play`` runs a Wake outcome: a new session plays
the mitosis over the row (the cell glides to the middle and divides there), Grok's Dispatch its burst, a resume one
bright press; each with its cue.
"""

from __future__ import annotations

import tkinter as tk

from PIL import ImageTk

from cli_avatars.app import wake_art, wake_cursor, wake_grok, wake_mitosis, wake_wire

SCALE = 2
ORDER = (("claude", wake_art), ("cursor", wake_cursor), ("grok", wake_grok))
IDLE_MS, ANIM_MS, HOLD_MS = 160, 60, 650
GLIDE = 6
GLOW = {"claude": "#ffcf4a", "cursor": "#88e4fc", "grok": "#dea6ff"}
SHIFT = 0x0001


def _photos(images) -> list:
    return [ImageTk.PhotoImage(wake_art.scaled(img, SCALE)) for img in images]


class WakeRow:
    """``on_wake(cli, shift)`` runs when a button is clicked."""

    def __init__(self, parent, bg: str, ink: str, dim: str, on_wake, minutes: int = wake_wire.WINDOW_MIN):
        self.frame = tk.Frame(parent, bg=bg)
        self._bg, self._on_wake = bg, on_wake
        self._cells: dict[str, dict] = {}
        self._tick = 0
        self._job = None
        self._overlay = None
        row = self._row = tk.Frame(self.frame, bg=bg)
        row.pack()
        for cli, mod in ORDER:
            box = tk.Frame(row, bg=bg)
            box.pack(side="left", padx=14)
            canvas = tk.Canvas(box, width=wake_art.W * SCALE, height=wake_art.H * SCALE, bg=bg,
                               highlightthickness=0, bd=0, cursor="hand2")
            canvas.pack()
            idle = _photos(mod.frames("idle"))
            cell = {"canvas": canvas, "idle": idle, "hover": _photos(mod.frames("hover"))[0],
                    "pressed": _photos(mod.frames("pressed"))[0], "state": "idle", "mod": mod}
            cell["item"] = canvas.create_image(0, 0, image=idle[0], anchor="nw")
            self._cells[cli] = cell
            label = "Dispatch" if cli == "grok" else "Wake"
            tk.Label(box, text=f"{wake_wire.NAMES[cli]} · {label}", bg=bg, fg=ink, font="DungeonText").pack()
            canvas.bind("<Enter>", lambda _e, c=cli: self._set(c, "hover"))
            canvas.bind("<Leave>", lambda _e, c=cli: self._set(c, "idle"))
            canvas.bind("<ButtonPress-1>", lambda _e, c=cli: self._set(c, "pressed"))
            canvas.bind("<ButtonRelease-1>", lambda e, c=cli: self._release(c, e))
        tk.Label(self.frame, text=f"Clic: reanuda (activa < {minutes} min) o nueva con handover · "
                                  "Mayús+clic: siempre nueva", bg=bg, fg=dim, font="DungeonText",
                 wraplength=520, justify="center").pack(pady=(2, 0))
        self._animate()

    def _set(self, cli: str, state: str) -> None:
        cell = self._cells[cli]
        cell["state"] = state
        self._draw(cell)

    def _draw(self, cell: dict) -> None:
        state = cell["state"]
        image = cell[state] if state in ("hover", "pressed") else cell["idle"][self._tick % len(cell["idle"])]
        cell["canvas"].itemconfigure(cell["item"], image=image)

    def _release(self, cli: str, event) -> None:
        cell = self._cells[cli]
        inside = 0 <= event.x < cell["canvas"].winfo_width() and 0 <= event.y < cell["canvas"].winfo_height()
        self._set(cli, "hover" if inside else "idle")
        if inside:
            self._on_wake(cli, bool(int(getattr(event, "state", 0)) & SHIFT))

    def _animate(self) -> None:
        self._tick += 1
        for cell in self._cells.values():
            if cell["state"] == "idle":
                self._draw(cell)
        try:
            self._job = self.frame.after(IDLE_MS, self._animate)
        except tk.TclError:
            self._job = None

    def play(self, app, cli: str, action: str) -> None:
        """The outcome's animation and cue; nothing for a Wake that did not start."""
        from cli_avatars.app import wake_cues

        if action in (wake_wire.RESUME, wake_wire.OPEN):
            self._set(cli, "pressed")
            self.frame.after(180, lambda: self._set(cli, "idle"))
            wake_cues.cue(app, "wake")
        elif action in (wake_wire.NEW, wake_wire.DISPATCH):
            wake_cues.cue(app, "dispatch" if action == wake_wire.DISPATCH else "mitosis")
            caption = "Dispatch · Handover" if action == wake_wire.DISPATCH else "Nueva sesión · Handover"
            self._overlay_play(cli, _photos(wake_mitosis.frames(self._cells[cli]["mod"])), caption)

    def _overlay_play(self, cli: str, photos: list, caption: str) -> None:
        """The animation over the whole row: the cell glides from its button to the middle and plays there."""
        if self._overlay is not None:
            self._overlay.destroy()
        row, canvas = self._row, self._cells[cli]["canvas"]
        over = tk.Canvas(row, bg=self._bg, highlightthickness=0, bd=0)
        over.place(x=0, y=0, relwidth=1.0, relheight=1.0)
        row.update_idletasks()
        mid = row.winfo_width() // 2
        start = canvas.winfo_rootx() - row.winfo_rootx() + canvas.winfo_width() // 2 - mid
        item = over.create_image(mid + start, 0, image=photos[0], anchor="n")
        over.create_text(mid, row.winfo_height() - 4, text=caption, fill=GLOW[cli], font="DungeonTitle", anchor="s")
        over._photos = photos
        self._overlay = over

        def step(i: int) -> None:
            if self._overlay is not over:
                return
            if i >= len(photos):
                over.destroy()
                self._overlay = None
                return
            glide = min(1.0, i / GLIDE)
            over.coords(item, mid + round(start * (1 - glide) ** 2), 0)
            over.itemconfigure(item, image=photos[i])
            over.after(HOLD_MS if i == len(photos) - 1 else ANIM_MS, step, i + 1)

        step(0)

    def destroy(self) -> None:
        if self._job is not None:
            try:
                self.frame.after_cancel(self._job)
            except tk.TclError:
                pass
        self.frame.destroy()
