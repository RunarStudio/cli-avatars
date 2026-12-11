"""SECOND-BRAIN.1 phase 7: the «PARA» tab, shown with ``vault.root``. The rituals (every, last run, next run, Run now),
the Obsidian kit button, projects and areas with goal and next step, waiting-on, and the Inbox with a File button
per item: an item moves to a PARA folder only when you pick one.
"""

from __future__ import annotations

import threading
import time
import tkinter as tk

from cli_avatars.app.log_panel import BG, CARD, DIM, GOLD, INK, SEL, describe
from vault import kit, layout, para, rituals
from vault import log as vlog


class ParaPanel:
    def __init__(self, parent, root, clock) -> None:
        self.parent, self.root, self.clock, self.running = parent, root, clock, None
        top = tk.Frame(parent, bg=BG)
        top.pack(fill="x", padx=8, pady=(8, 4))
        tk.Label(top, text="PARA", bg=BG, fg=GOLD, font="DungeonTitle", anchor="w").pack(side="left")
        self.kit_button = tk.Button(top, text="Obsidian kit", bg=SEL, fg=INK, relief="flat", font="DungeonText",
                                    padx=8, command=self.install_kit)
        self.kit_button.pack(side="right")
        self.kit_note = tk.Label(top, text="", bg=BG, fg=DIM, font="DungeonText")
        self.kit_note.pack(side="right", padx=8)
        self.rows = tk.Frame(parent, bg=BG)
        self.rows.pack(fill="x", padx=8)
        frame = tk.Frame(parent, bg=CARD)
        frame.pack(fill="both", expand=True, padx=8, pady=8)
        self.text = tk.Text(frame, bg=CARD, fg=INK, relief="flat", wrap="word", padx=10, pady=8, font="DungeonText",
                            cursor="arrow", state="disabled")
        bar = tk.Scrollbar(frame, command=self.text.yview)
        self.text.configure(yscrollcommand=bar.set)
        bar.pack(side="right", fill="y")
        self.text.pack(fill="both", expand=True)
        self.text.tag_configure("head", foreground=GOLD)
        self.text.tag_configure("dim", foreground=DIM)
        self.buttons: dict[str, tk.Button] = {}
        self.labels: dict[str, tk.Label] = {}
        self.items: list[dict] = []
        self.refresh()

    def refresh(self) -> None:
        now, state = time.time(), self.clock.state()
        for name in rituals.TITLES:
            if name not in self.clock.jobs:
                continue
            every, _run, allowed = self.clock.jobs[name]
            if name not in self.labels:
                row = tk.Frame(self.rows, bg=BG)
                row.pack(fill="x", pady=2)
                self.buttons[name] = tk.Button(row, bg=SEL, fg=INK, relief="flat", font="DungeonText", padx=8,
                                               command=lambda n=name: self.run_now(n))
                self.buttons[name].pack(side="right")
                self.labels[name] = tk.Label(row, bg=BG, fg=INK, font="DungeonText", anchor="w")
                self.labels[name].pack(side="left", fill="x", expand=True)
            self.labels[name].configure(text=describe(name, every(), state.get(name), now))
            busy, mine = self.running is not None, allowed()
            self.buttons[name].configure(text="Running…" if busy and self.running == name else
                                         "Run now" if mine else "Not the keeper PC",
                                         state="normal" if mine and not busy else "disabled")
        self._fill()

    def _fill(self) -> None:
        text = self.text
        text.configure(state="normal")
        text.delete("1.0", "end")
        text.insert("end", "Projects and areas\n", "head")
        for row in para.areas(self.root) or [{"name": "none yet", "goal": "", "next": ""}]:
            text.insert("end", f"{row['name']} · goal: {row['goal'] or '—'} · next: {row['next'] or '—'}\n")
        text.insert("end", "\nWaiting on\n", "head")
        for row in para.waiting(self.root) or [{"title": "nothing", "waiting": ""}]:
            text.insert("end", f"{row['title']}" + (f" · {row['waiting']}" if row["waiting"] else "") + "\n")
        self.items = para.inbox(self.root)
        text.insert("end", f"\nInbox ({len(self.items)})\n", "head")
        if not self.items:
            text.insert("end", "Inbox is empty.\n", "dim")
        for index, item in enumerate(self.items):
            button = tk.Menubutton(text, text="File…", bg=SEL, fg=INK, relief="flat", font="DungeonText")
            menu = tk.Menu(button, tearoff=0)
            for dest in self.targets():
                menu.add_command(label=dest, command=lambda i=index, d=dest: self.file(i, d))
            button.configure(menu=menu)
            text.window_create("end", window=button)
            text.insert("end", f"  {item['text']}\n")
        text.configure(state="disabled")

    def targets(self) -> list[str]:
        out = []
        for part in (layout.PROJECTS, layout.AREAS):
            base = self.root / part
            out += sorted(f"{part}/{p.name}" for p in base.iterdir() if p.is_dir()) if base.is_dir() else []
        return out + [layout.RESOURCES, layout.ARCHIVE]

    def file(self, index: int, dest: str) -> None:
        """File Inbox item ``index`` into ``dest``; one ``file.write`` log line."""
        made = para.file_item(self.root, self.items[index], dest)
        vlog.write(self.root, "you", "file.write", ref=made, pc=self.clock.pc)
        self._fill()

    def install_kit(self) -> None:
        made = kit.install(self.root)
        self.kit_note.configure(text=f"{len(made)} kit files added" if made else "Kit already in the vault")

    def run_now(self, name: str) -> None:
        if self.running is not None:
            return
        self.running = name
        worker = threading.Thread(target=self.clock.run_now, args=(name,), daemon=True)
        worker.start()
        self.refresh()
        self._wait(worker)

    def _wait(self, worker: threading.Thread) -> None:
        if worker.is_alive():
            self.parent.after(200, lambda: self._wait(worker))
            return
        self.running = None
        self.refresh()


def install(view) -> None:
    """The PARA tab's panel on ``view._para``, on the Log tab's clock; nothing without it."""
    log = getattr(view.app, "_log_panel", None)
    if log is not None:
        view.app._para_panel = ParaPanel(view._para, log.root, log.clock)
