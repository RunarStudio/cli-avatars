"""VAULT.2: the «Foro» tab, shown with ``vault.root`` set. Task threads by last activity with status and tags,
filtered by status or tag; clicking one shows its note and its conversation (the ``.chat.md``). Read-only; vault
text is shown as data. Redrawn when the watcher sees a change, checked every 2 s while the tab is shown.
"""

from __future__ import annotations

import time
import tkinter as tk

from board.model import COLUMNS
from cli_avatars.app.tasks_view import STATUS_BADGES
from vault import forum, watch

BG, CARD, INK, DIM, GOLD, FIELD = "#141018", "#1b1524", "#e8e6f4", "#9a98b8", "#ffcf4a", "#0d0a14"
SHOWN = 100


def age(last: float, now: float | None = None) -> str:
    seconds = max(0, int((time.time() if now is None else now) - last))
    for size, unit in ((86400, "d"), (3600, "h"), (60, "m")):
        if seconds >= size:
            return f"{seconds // size}{unit}"
    return "now"


class ForumPanel:
    def __init__(self, parent, root, shown) -> None:
        self.root, self.shown, self.status, self.path = root, shown, "", None
        self.watcher = watch.Watcher(root)
        bar = tk.Frame(parent, bg=BG)
        bar.pack(fill="x", padx=8, pady=(8, 4))
        tk.Label(bar, text="Foro", bg=BG, fg=GOLD, font="DungeonTitle").pack(side="left", padx=(0, 10))
        self.buttons = {}
        for name in ("", *COLUMNS):
            button = tk.Button(bar, text=name.upper() or "ALL", relief="flat", bd=0, padx=6, font="DungeonText",
                               command=lambda n=name: self.pick(n))
            button.pack(side="left", padx=2)
            self.buttons[name] = button
        self.tag = tk.StringVar()
        tk.Label(bar, text="#", bg=BG, fg=DIM, font="DungeonText").pack(side="left", padx=(10, 0))
        entry = tk.Entry(bar, textvariable=self.tag, width=14, bg=FIELD, fg=INK, insertbackground=INK, relief="flat")
        entry.pack(side="left")
        entry.bind("<KeyRelease>", lambda _e: self.refresh(force=True))
        body = tk.PanedWindow(parent, orient="horizontal", bg=BG, sashwidth=4, bd=0)
        body.pack(fill="both", expand=True, padx=8, pady=(0, 8))
        self.list = self._text(body, 30)
        self.view = self._text(body, 72)
        body.add(self.list.master, minsize=220)
        body.add(self.view.master, minsize=260)
        for name, (_label, color) in STATUS_BADGES.items():
            self.list.tag_configure(name, foreground="white", background=color)
        for widget in (self.list, self.view):
            widget.tag_configure("title", foreground=INK, font="DungeonTitle")
            widget.tag_configure("dim", foreground=DIM)
            widget.tag_configure("who", foreground=GOLD)
        self.list.tag_configure("open", background="#22183a")
        self.pick("")

    def _text(self, parent, width: int) -> tk.Text:
        frame = tk.Frame(parent, bg=CARD)
        text = tk.Text(frame, width=width, bg=CARD, fg=INK, relief="flat", wrap="word", padx=10, pady=8,
                       font="DungeonText", cursor="arrow", state="disabled")
        bar = tk.Scrollbar(frame, command=text.yview)
        text.configure(yscrollcommand=bar.set)
        bar.pack(side="right", fill="y")
        text.pack(fill="both", expand=True)
        return text

    def pick(self, status: str) -> None:
        self.status = status
        for name, button in self.buttons.items():
            on = name == status
            button.configure(bg=GOLD if on else CARD, fg=FIELD if on else INK)
        self.refresh(force=True)

    def watch(self) -> None:
        """From a 2 s timer: redraw when a note or chat changed while the tab is shown."""
        if self.shown():
            self.refresh()

    def refresh(self, force: bool = False) -> None:
        if not self.watcher.poll() and not force:
            return
        rows = forum.threads(self.root, status=self.status or None, tag=self.tag.get().strip() or None)[:SHOWN]
        text = self._open(self.list)
        if not rows:
            text.insert("end", "No threads here yet.", "dim")
        for n, row in enumerate(rows):
            tag = f"row{n}"
            label = STATUS_BADGES.get(row.status, (row.status.upper(), ""))[0]
            text.insert("end", f" {label} ", (row.status, tag))
            text.insert("end", f" {row.title}\n", ("title", tag) + (("open",) if row.path == self.path else ()))
            meta = " · ".join([row.project, *(f"#{t}" for t in row.tags), age(row.last)])
            text.insert("end", f"{meta}\n\n", ("dim", tag))
            text.tag_bind(tag, "<Button-1>", lambda _e, p=row.path: self.show(p))
        text.configure(state="disabled")
        if self.path is not None:
            self.show(self.path)
        elif rows:
            self.show(rows[0].path)

    def show(self, path) -> None:
        if self.path != path:
            self.path = path
            self.refresh(force=True)
            return
        row, body, entries = forum.thread(path)
        text = self._open(self.view)
        text.insert("end", f"{row.title}\n", "title")
        text.insert("end", " · ".join([row.status, row.project, *(f"#{t}" for t in row.tags)]) + "\n\n", "dim")
        text.insert("end", body.strip() + "\n\n" if body.strip() else "")
        text.insert("end", f"Conversation · {len(entries)}\n", "dim")
        for at, who, said in entries:
            text.insert("end", f"\n{at} · {who}\n", "who")
            text.insert("end", said + "\n")
        text.configure(state="disabled")

    @staticmethod
    def _open(text: tk.Text) -> tk.Text:
        text.configure(state="normal")
        text.delete("1.0", "end")
        return text


def install(view) -> None:
    """The Foro tab's panel on ``view._forum``; nothing without ``vault.root``."""
    from cli_avatars.app import tiers

    root = tiers.vault_root(getattr(view.app, "config", None))
    if root is None:
        return
    panel = view.app._forum_panel = ForumPanel(view._forum, root, lambda: view._center == "forum")

    def tick() -> None:
        panel.watch()
        view._forum.after(int(watch.EVERY_S * 1000), tick)

    view._forum.after(int(watch.EVERY_S * 1000), tick)
