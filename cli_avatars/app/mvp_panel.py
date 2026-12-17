"""Tasks column for the single-window MVP. Read-only. No Tk in ``mvp_tasks``."""

from __future__ import annotations

import tkinter as tk
from pathlib import Path

from cli_avatars.app import mvp_tasks

_BG = "#141018"
_BAR = "#111018"
_ROW = "#1c1726"
_SEL = "#2c2640"
_EDGE = "#3a3348"
_INK = "#e8e6f4"
_DIM = "#9a98b8"
_GOLD = "#ffcf4a"
_SECTION = mvp_tasks.COLORS


class TasksSide:
    """Three lists and a compact preview. Rows are rebuilt on refresh."""

    def __init__(self, parent):
        self.frame = tk.Frame(parent, bg=_BG)
        self.selected = ""
        self.rows: dict[str, tk.Frame] = {}
        self._by_rel: dict[str, object] = {}
        head = tk.Frame(self.frame, bg=_BAR)
        head.pack(fill="x")
        tk.Label(head, text="Tasks", bg=_BAR, fg=_GOLD, font="DungeonTitle", anchor="w").pack(
            side="left", padx=12, pady=8,
        )
        self.preview = tk.Frame(self.frame, bg=_BAR, highlightthickness=1, highlightbackground=_EDGE)
        self.preview.pack(fill="x", side="bottom")
        body = tk.Frame(self.frame, bg=_BG)
        body.pack(fill="both", expand=True)
        self.canvas = tk.Canvas(body, bg=_BG, highlightthickness=0, bd=0)
        self._scroll = tk.Scrollbar(body, command=self.canvas.yview)
        self.inner = tk.Frame(self.canvas, bg=_BG)
        self.inner.bind("<Configure>", self._fit_scroll)
        self.canvas.create_window((0, 0), window=self.inner, anchor="nw", tags="inner")
        self.canvas.configure(yscrollcommand=self._scroll.set)
        self.canvas.pack(side="left", fill="both", expand=True)
        self.canvas.bind("<Configure>", self._fit_width, add="+")
        self.preview_title = tk.Label(
            self.preview, text="Select a task", bg=_BAR, fg=_INK, font="DungeonTitle", anchor="w", justify="left",
        )
        self.preview_title.pack(fill="x", padx=12, pady=(8, 0))
        self.preview_meta = tk.Label(self.preview, text="", bg=_BAR, fg=_DIM, font="DungeonText", anchor="w")
        self.preview_meta.pack(fill="x", padx=12)
        self.preview_next = tk.Label(
            self.preview, text="", bg=_BAR, fg=_INK, font="DungeonText", anchor="w", justify="left", wraplength=300,
        )
        self.preview_next.pack(fill="x", padx=12, pady=(4, 0))
        self.preview_path = tk.Label(
            self.preview, text="", bg=_BAR, fg=_DIM, font="DungeonText", anchor="w", justify="left", wraplength=300,
        )
        self.preview_path.pack(fill="x", padx=12, pady=(2, 8))
        self.preview.bind("<Configure>", self._wrap)

    def _fit_width(self, event) -> None:
        self.canvas.itemconfigure("inner", width=event.width)
        self._fit_scroll()

    def _fit_scroll(self, _event=None) -> None:
        self.canvas.configure(scrollregion=self.canvas.bbox("all"))
        box = self.canvas.bbox("all")
        height = self.canvas.winfo_height()
        needed = 0 if not box else box[3] - box[1]
        if height > 1 and needed > height + 2:
            if not self._scroll.winfo_manager():
                self._scroll.pack(side="right", fill="y")
        elif self._scroll.winfo_manager():
            self._scroll.pack_forget()

    def _wrap(self, event) -> None:
        width = max(120, int(event.width) - 24)
        self.preview_next.config(wraplength=width)
        self.preview_path.config(wraplength=width)
        self.preview_title.config(wraplength=width)

    def show(self, tasks: list) -> None:
        groups = mvp_tasks.classify(tasks)
        self._by_rel = {getattr(task, "rel", ""): task for task in tasks if getattr(task, "rel", "")}
        for child in self.inner.winfo_children():
            child.destroy()
        self.rows = {}
        for key, title in mvp_tasks.SECTIONS:
            rows = groups[key]
            tk.Label(
                self.inner, text=f"{title}   {len(rows)}", bg=_BG, fg=_SECTION[key], font="DungeonTitle", anchor="w",
            ).pack(fill="x", padx=12, pady=(8, 2))
            if not rows:
                tk.Label(self.inner, text="—", bg=_BG, fg=_DIM, font="DungeonText", anchor="w").pack(
                    fill="x", padx=16,
                )
            for task in rows:
                self._row(task)
        closed = len(groups[mvp_tasks.CLOSED])
        tk.Label(
            self.inner, text=f"Hechas   {closed}", bg=_BG, fg=_DIM, font="DungeonText", anchor="w",
        ).pack(fill="x", padx=12, pady=(12, 8))
        if self.selected not in self._by_rel:
            self.selected = ""
        self._show_preview()

    def _row(self, task) -> None:
        rel = getattr(task, "rel", "") or ""
        row = tk.Frame(self.inner, bg=_ROW, highlightthickness=1, highlightbackground=_EDGE, cursor="hand2")
        row.pack(fill="x", padx=10, pady=1)
        mark = mvp_tasks.badge(task)
        title = mvp_tasks.preview(task)["title"]
        holder = mvp_tasks.who(task)
        line = tk.Frame(row, bg=_ROW)
        line.pack(fill="x", padx=8, pady=3)
        tk.Label(line, text=mark, bg=_ROW, fg="#c8b48a", font="DungeonText", anchor="w").pack(side="left")
        tk.Label(line, text=_short(title, 28), bg=_ROW, fg=_INK, font="DungeonText", anchor="w").pack(
            side="left", padx=(8, 0),
        )
        if holder:
            tk.Label(line, text=holder, bg=_ROW, fg=_DIM, font="DungeonText", anchor="e").pack(side="right")
        self.rows[rel] = row
        choose = lambda _e, key=rel: self.select(key)
        row.bind("<Button-1>", choose)
        for child in row.winfo_children():
            child.bind("<Button-1>", choose)
            for grand in child.winfo_children():
                grand.bind("<Button-1>", choose)

    def select(self, rel: str) -> None:
        self.selected = rel
        for key, row in self.rows.items():
            bg = _SEL if key == rel else _ROW
            _paint(row, bg)
        self._show_preview()

    def _show_preview(self) -> None:
        task = self._by_rel.get(self.selected)
        if task is None:
            self.preview_title.config(text="Select a task")
            self.preview_meta.config(text="")
            self.preview_next.config(text="")
            self.preview_path.config(text="")
            return
        fields = mvp_tasks.preview(task)
        who = fields["who"]
        meta = fields["status"]
        if fields["badge"]:
            meta = f"{fields['badge']}  ·  {meta}"
        if who:
            meta = f"{meta}  ·  {who}"
        self.preview_title.config(text=fields["title"])
        self.preview_meta.config(text=meta)
        self.preview_next.config(text="Next  " + (fields["next"] or "—"))
        self.preview_path.config(text=fields["path"])


def pack_toolbar(view, root) -> None:
    """Title, vault name, Refresh and Settings. The legacy bar is already built and hidden."""
    bar = tk.Frame(root, bg=_BAR, highlightthickness=1, highlightbackground=_EDGE)
    view._mvp_bar = bar
    tk.Label(bar, text="CLI Avatars", bg=_BAR, fg=_INK, font="DungeonTitle").pack(side="left", padx=(12, 4), pady=6)
    view._mvp_vault = tk.Label(
        bar, text="·  " + mvp_tasks.vault_caption(getattr(view.app, "config", None)),
        bg=_BAR, fg=_DIM, font="DungeonText",
    )
    view._mvp_vault.pack(side="left", padx=4)
    view._mvp_settings_btn = _button(bar, "Settings", lambda: _settings(view))
    view._mvp_refresh_btn = _button(bar, "Refresh", lambda: refresh(view))
    body = getattr(view, "_body", None)
    if body is not None:
        bar.pack(fill="x", before=body)
    else:
        bar.pack(fill="x")
    try:
        root.title("CLI Avatars")
    except tk.TclError:
        pass


def open_tasks(view) -> None:
    """Show the tasks column and reload it."""
    panel = ensure(view)
    try:
        view._settings.pack_forget()
    except (tk.TclError, AttributeError):
        pass
    if not panel.frame.winfo_manager():
        panel.frame.pack(in_=view._right_body, fill="both", expand=True)
    view._mvp_settings = False
    btn = getattr(view, "_mvp_settings_btn", None)
    if btn is not None:
        btn.config(text="Settings")
    refresh(view)


def open_settings(view) -> None:
    """The existing settings frame, in this column, without the chat tabs."""
    ensure_settings = getattr(view, "_ensure_settings", None)
    if ensure_settings is not None:
        ensure_settings()
    panel = getattr(view, "_mvp_panel", None)
    if panel is not None:
        panel.frame.pack_forget()
    try:
        view._settings.pack(in_=view._right_body, fill="both", expand=True)
    except (tk.TclError, AttributeError):
        return
    view._mvp_settings = True
    btn = getattr(view, "_mvp_settings_btn", None)
    if btn is not None:
        btn.config(text="Tasks")


def refresh(view) -> None:
    """Re-read the vault. Failures leave the lists empty instead of raising."""
    panel = getattr(view, "_mvp_panel", None)
    if panel is None:
        return
    app = view.app
    config = getattr(app, "config", None)
    try:
        root = mvp_tasks.mvp_vault_root(config, _data_dir(app))
        tasks = mvp_tasks.load_tasks(root)
    except OSError:
        tasks = []
    label = getattr(view, "_mvp_vault", None)
    if label is not None:
        label.config(text="·  " + mvp_tasks.vault_caption(config))
    panel.show(tasks)


def ensure(view) -> TasksSide:
    panel = getattr(view, "_mvp_panel", None)
    if panel is None:
        panel = view._mvp_panel = TasksSide(view._right_body)
    return panel


def follow(view) -> None:
    """MVP.5: the column re-reads whenever the map does, so an edit from another process (MCP) shows in both."""
    rooms = getattr(view.app, "_session_rooms", None)
    if hasattr(rooms, "on_change"):
        rooms.on_change = lambda: view.scene.after_idle(refresh, view)


def _settings(view) -> None:
    if getattr(view, "_mvp_settings", False):
        setter = getattr(view, "set_right", None)
        if setter is not None:
            setter(True, "tasks")
        return
    show = getattr(view, "show_settings", None)
    if show is not None:
        show()


def _data_dir(app) -> Path:
    return mvp_tasks.data_dir(app)


def _button(parent, text: str, command) -> tk.Button:
    btn = tk.Button(
        parent, text=text, command=command, bg="#1f1a2b", fg=_INK, activebackground="#2a2438",
        activeforeground="#ffffff", relief="flat", bd=0, padx=10, pady=4, cursor="hand2", font="DungeonText",
        highlightthickness=1, highlightbackground=_EDGE,
    )
    btn.pack(side="right", padx=6, pady=6)
    return btn


def _short(text: str, limit: int = 42) -> str:
    if len(text) <= limit:
        return text
    return text[: limit - 1] + "…"


def _paint(widget, bg: str) -> None:
    try:
        widget.configure(bg=bg)
    except tk.TclError:
        return
    for child in widget.winfo_children():
        _paint(child, bg)
