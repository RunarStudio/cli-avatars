"""Tasks column for the single-window MVP. Read-only. No Tk in ``mvp_tasks``."""

from __future__ import annotations

import tkinter as tk
from pathlib import Path

from cli_avatars.app import mvp_tasks
from cli_avatars.app.scroll_fit import FitScroll

_BG = "#141018"
_BAR = "#111018"
_ROW = "#1c1726"
_SEL = "#2c2640"
_EDGE = "#3a3348"
_INK = "#e8e6f4"
_DIM = "#9a98b8"
_GOLD = "#ffcf4a"
_SECTION = mvp_tasks.COLORS
PREVIEW_MAX = 150


class TasksSide:
    """Three lists, a folded Backlog and a compact preview. Rows are kept by ``rel`` and only change what changed:
    a refresh that finds the same tasks builds and repaints nothing (T2765: rebuilt rows lagged the window and, on
    Windows, showed stale map pixels in their badges). ``on_open(rel)`` runs when a row is clicked."""

    def __init__(self, parent, on_open=None):
        self.frame = tk.Frame(parent, bg=_BG)
        self.selected = ""
        self.on_open = on_open
        self.rows: dict[str, tk.Frame] = {}
        self._by_rel: dict[str, object] = {}
        self._seen = None
        self._packed: list = []
        self.backlog_open = False
        head = tk.Frame(self.frame, bg=_BAR)
        head.pack(fill="x")
        tk.Label(head, text="Tasks", bg=_BAR, fg=_GOLD, font="DungeonTitle", anchor="w").pack(
            side="left", padx=12, pady=8,
        )
        self.preview = tk.Frame(self.frame, bg=_BAR, highlightthickness=1, highlightbackground=_EDGE)
        self.preview.pack(fill="x", side="bottom")
        self.preview_box = FitScroll(self.preview, _BAR, _EDGE, cap=PREVIEW_MAX)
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
        self.heads = {key: _label(self.inner, "", _SECTION[key], "DungeonTitle") for key, _title in mvp_tasks.SECTIONS}
        self.empty = {key: _label(self.inner, "—", _DIM) for key, _title in mvp_tasks.SECTIONS}
        self.backlog_head = _label(self.inner, "", _DIM, "DungeonTitle")
        self.backlog_head.configure(cursor="hand2")
        self.backlog_head.bind("<Button-1>", lambda _e: self.toggle_backlog())
        self.done = _label(self.inner, "", _DIM)
        shown = self.preview_box.inner
        self.preview_title = tk.Label(
            shown, text="Select a task", bg=_BAR, fg=_INK, font="DungeonTitle", anchor="w", justify="left",
        )
        self.preview_title.pack(fill="x", padx=12, pady=(8, 0))
        self.preview_meta = tk.Label(shown, text="", bg=_BAR, fg=_DIM, font="DungeonText", anchor="w", justify="left")
        self.preview_meta.pack(fill="x", padx=12)
        self.preview_next = tk.Label(
            shown, text="", bg=_BAR, fg=_INK, font="DungeonText", anchor="w", justify="left", wraplength=300,
        )
        self.preview_next.pack(fill="x", padx=12, pady=(4, 0))
        self.preview_path = tk.Label(
            shown, text="", bg=_BAR, fg=_DIM, font="DungeonText", anchor="w", justify="left", wraplength=300,
        )
        self.preview_path.pack(fill="x", padx=12, pady=(2, 8))
        self.preview.bind("<Configure>", self._wrap)
        self.preview_box.wheel_on(shown)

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
        width = max(120, int(event.width) - 36)
        for label in (self.preview_next, self.preview_path, self.preview_title, self.preview_meta):
            if int(label.cget("wraplength")) != width:
                label.config(wraplength=width)

    def show(self, tasks: list) -> None:
        """Lay out ``tasks``. Nothing is touched when the rows would read the same as now."""
        groups = mvp_tasks.classify(tasks)
        lines = {key: [_line(task) for task in groups[key]] for key in (*self.heads, mvp_tasks.BACKLOG)}
        seen = (lines, len(groups[mvp_tasks.CLOSED]), self.backlog_open)
        self._by_rel = {getattr(task, "rel", ""): task for task in tasks if getattr(task, "rel", "")}
        if self.selected not in self._by_rel:
            self.selected = ""
        if seen != self._seen:
            self._seen = seen
            self._lay(lines, len(groups[mvp_tasks.CLOSED]))
        self._show_preview()

    def _lay(self, lines: dict, closed: int) -> None:
        order = []
        for key, title in mvp_tasks.SECTIONS:
            _text(self.heads[key], f"{title}   {len(lines[key])}")
            order.append((self.heads[key], {"padx": 12, "pady": (8, 2)}))
            if not lines[key]:
                order.append((self.empty[key], {"padx": 16}))
            order += [(self._row(line), {"padx": 10, "pady": 1}) for line in lines[key]]
        backlog = lines[mvp_tasks.BACKLOG]
        arrow = "▾" if self.backlog_open else "▸"
        _text(self.backlog_head, f"{arrow} Backlog / ocultas  ({len(backlog)})")
        order.append((self.backlog_head, {"padx": 12, "pady": (12, 2)}))
        rows = [self._row(line) for line in backlog]
        if self.backlog_open:
            order += [(row, {"padx": 10, "pady": 1}) for row in rows]
        _text(self.done, f"Hechas   {closed}")
        order.append((self.done, {"padx": 12, "pady": (12, 8)}))
        keep = {line[0] for key in lines for line in lines[key]}
        for rel in [rel for rel in self.rows if rel not in keep]:
            self.rows.pop(rel).destroy()
        widgets = [widget for widget, _opts in order]
        if widgets != self._packed:
            for widget in self._packed:
                if widget.winfo_exists():
                    widget.pack_forget()
            for widget, opts in order:
                widget.pack(fill="x", **opts)
            self._packed = widgets

    def toggle_backlog(self) -> None:
        self.backlog_open = not self.backlog_open
        self.show(list(self._by_rel.values()))

    def _row(self, line: tuple) -> tk.Frame:
        rel, mark, title, holder = line
        row = self.rows.get(rel)
        if row is None:
            row = self.rows[rel] = tk.Frame(self.inner, bg=_ROW, highlightthickness=1, highlightbackground=_EDGE,
                                            cursor="hand2")
            strip = tk.Frame(row, bg=_ROW)
            strip.pack(fill="x", padx=8, pady=3)
            row.labels = (tk.Label(strip, bg=_ROW, fg="#c8b48a", font="DungeonText", anchor="w"),
                          tk.Label(strip, bg=_ROW, fg=_INK, font="DungeonText", anchor="w"),
                          tk.Label(strip, bg=_ROW, fg=_DIM, font="DungeonText", anchor="e"))
            for column, (label, pad) in enumerate(zip(row.labels, (0, (8, 0), (6, 0)), strict=True)):
                label.grid(row=0, column=column * 2, sticky="w", padx=pad)
            strip.grid_columnconfigure(0, weight=1)  # a narrow column (150 % DPI) cuts the badge, not the title
            strip.grid_columnconfigure(3, weight=1000)
            for widget in (row, strip, *row.labels):
                widget.bind("<Button-1>", lambda _e, key=rel: self.click(key))
            _paint(row, _SEL if rel == self.selected else _ROW)
        for label, text in zip(row.labels, (mark, _short(title, 28), holder), strict=True):
            _text(label, text)
        return row

    def click(self, rel: str) -> None:
        self.select(rel)
        if self.on_open is not None:
            self.on_open(rel)

    def select(self, rel: str) -> None:
        if rel != self.selected:
            for key in (self.selected, rel):
                if key in self.rows:
                    _paint(self.rows[key], _SEL if key == rel else _ROW)
        self.selected = rel
        self._show_preview()

    def _show_preview(self) -> None:
        task = self._by_rel.get(self.selected)
        if task is None:
            _text(self.preview_title, "Select a task")
            _text(self.preview_meta, "")
            _text(self.preview_next, "")
            _text(self.preview_path, "")
            return
        fields = mvp_tasks.preview(task)
        who = fields["who"]
        meta = fields["status"]
        if fields["badge"]:
            meta = f"{fields['badge']}  ·  {meta}"
        if who:
            meta = f"{meta}  ·  {who}"
        _text(self.preview_title, fields["title"])
        _text(self.preview_meta, meta)
        _text(self.preview_next, "Next  " + (fields["next"] or "—"))
        _text(self.preview_path, fields["path"])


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
        panel = view._mvp_panel = TasksSide(view._right_body, lambda rel: _open_detail(view, rel))
    return panel


def _open_detail(view, rel: str) -> None:
    """A row's click opens the same detail panel as its map room."""
    from cli_avatars.app import detail_panel

    app = view.app
    detail_panel.open_task(view, mvp_tasks.mvp_vault_root(getattr(app, "config", None), _data_dir(app)), rel)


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


def _line(task) -> tuple:
    """What a row shows: ``(rel, badge, title, holder)``."""
    rel = getattr(task, "rel", "") or ""
    return rel, mvp_tasks.badge(task), mvp_tasks.preview(task)["title"], mvp_tasks.who(task)


def _label(parent, text: str, fg: str, font: str = "DungeonText") -> tk.Label:
    return tk.Label(parent, text=text, bg=_BG, fg=fg, font=font, anchor="w")


def _text(label, text: str) -> None:
    """Set a label's text only when it differs: an equal ``config`` still repaints it."""
    if label.cget("text") != text:
        label.config(text=text)


def _paint(widget, bg: str) -> None:
    try:
        widget.configure(bg=bg)
    except tk.TclError:
        return
    for child in widget.winfo_children():
        _paint(child, bg)
