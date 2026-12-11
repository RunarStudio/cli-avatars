"""SECOND-BRAIN.1 phase 6: the «Log» tab, shown with ``vault.root``. The jobs (every, last run, next run, Run now) over
this PC's log lines of the month, newest first. It owns the clock, ticked each minute off the Tk thread.
"""

from __future__ import annotations

import threading
import time
import tkinter as tk

from vault import jobs, memjob, rituals
from vault import log as vlog

BG, CARD, INK, DIM, GOLD, OK, BAD, SEL = "#141018", "#1b1524", "#e8e6f4", "#9a98b8", "#ffcf4a", "#7dff8a", "#ff8866", \
    "#223366"
SHOWN = 300
TICK_MS = 60_000
TITLES = {memjob.NAME: "Memory job", **rituals.TITLES}


def describe(name: str, seconds: int | None, last: dict | None, now: float) -> str:
    """One job row: every, last run and next run in words."""
    parts = [TITLES.get(name, name), f"every {memjob.label(seconds)}"]
    if isinstance(last, dict) and isinstance(last.get("last"), (int, float)):
        parts.append(f"last run {memjob.span(now - last['last'])} ago, {'ok' if last.get('ok') else 'failed'}")
        if seconds is not None:
            wait = last["last"] + seconds - now
            parts.append(f"next in {memjob.span(wait)}" if wait > 0 else "next: now")
    else:
        parts.append("not run yet")
    return " · ".join(parts)


def line(row: dict) -> str:
    numbers = " ".join(f"{k}={v}" for k, v in row.items() if k not in ("t", "pc", "who", "verb", "ref", "ok"))
    words = [str(row.get("t", ""))[5:16].replace("T", " "), str(row.get("who", "")), str(row.get("verb", "")),
             str(row.get("ref", "")), "ok" if row.get("ok") else "failed", numbers]
    return " · ".join(w for w in words if w)


class LogPanel:
    def __init__(self, parent, root, clock: jobs.Clock) -> None:
        self.parent, self.root, self.clock, self.running = parent, root, clock, None
        tk.Label(parent, text="Log", bg=BG, fg=GOLD, font="DungeonTitle", anchor="w").pack(fill="x", padx=8,
                                                                                            pady=(8, 4))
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
        self.text.tag_configure("bad", foreground=BAD)
        self.text.tag_configure("dim", foreground=DIM)
        self.buttons: dict[str, tk.Button] = {}
        self.labels: dict[str, tk.Label] = {}
        self.refresh()

    def refresh(self) -> None:
        now, state = time.time(), self.clock.state()
        for name, (every, _run, allowed) in self.clock.jobs.items():
            if name not in self.labels:
                row = tk.Frame(self.rows, bg=BG)
                row.pack(fill="x", pady=2)
                self.buttons[name] = tk.Button(row, bg=SEL, fg=INK, activebackground="#334477", relief="flat",
                                               font="DungeonText", padx=8, command=lambda n=name: self.run_now(n))
                self.buttons[name].pack(side="right")
                self.labels[name] = tk.Label(row, bg=BG, fg=INK, font="DungeonText", anchor="w")
                self.labels[name].pack(side="left", fill="x", expand=True)
            self.labels[name].configure(text=describe(name, every(), state.get(name), now))
            busy, mine = self.running is not None, allowed()
            self.buttons[name].configure(text="Running…" if busy and self.running == name else
                                         "Run now" if mine else "Not the keeper PC",
                                         state="normal" if mine and not busy else "disabled")
        rows = vlog.month(self.root, pc=self.clock.pc)[-SHOWN:][::-1]
        self.text.configure(state="normal")
        self.text.delete("1.0", "end")
        if not rows:
            self.text.insert("end", "Nothing logged this month yet.", "dim")
        for row in rows:
            self.text.insert("end", line(row) + "\n", () if row.get("ok") else ("bad",))
        self.text.configure(state="disabled")

    def run_now(self, name: str) -> None:
        """Run one job off the Tk thread; the tab redraws when it ends."""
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
    """The Log tab's panel on ``view._log`` and the clock; nothing without ``vault.root``."""
    from cli_avatars.app import tiers

    config = getattr(view.app, "config", None)
    root = tiers.vault_root(config)
    if root is None:
        return
    clock = jobs.Clock(root, keep_days=vlog.keep_days(config))
    memjob.register(clock, lambda: getattr(view.app, "config", None), root)
    rituals.register(clock, lambda: getattr(view.app, "config", None), root)
    panel = view.app._log_panel = LogPanel(view._log, root, clock)

    def tick() -> None:
        threading.Thread(target=clock.tick, daemon=True).start()
        if view._center == "log":
            panel.refresh()
        view._log.after(TICK_MS, tick)

    view._log.after(TICK_MS, tick)
