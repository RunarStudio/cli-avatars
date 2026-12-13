"""UI-FORGE: the Kanban window: the task board and the open tasks, each with Copy id, beside the Dungeon.

Opened from Tasks in the toolbar or the Atelier's board on the map. Closing or Escape hides it, so the board keeps its
filters and open card. Copy id puts a card's id on the clipboard to paste into a Claude or Grok chat. Archive completed
archives every done task at once (Undo right after; Reopen on any archived task); nothing is deleted.
"""

from __future__ import annotations

import tkinter as tk

from cli_avatars.app import tasks_archive
from cli_avatars.app.capture_strip import HOTKEY
from cli_avatars.app.tasks_card import GOLD
from cli_avatars.app.tasks_view import ALL, STATUS_BADGES, open_tasks
from cli_avatars.app.toolbar_widgets import paint

_BG = "#141018"
_SIDE = "#1a1422"
_INK = "#d8b890"
_DIM = "#9a98b8"
LIST_W = 260
EVERY_MS = 2000
TITLE_MAX = 34
ID_SHOWN = 8


def shown(view) -> bool:
    top = getattr(view, "_kanban", None)
    try:
        return top is not None and top.state() == "normal"
    except tk.TclError:
        return False


def open_window(view) -> None:
    """Show the window (built on first use) with the board and a fresh list; raise it when it is open."""
    top = getattr(view, "_kanban", None) or _build(view)
    try:
        top.deiconify()
        top.lift()
    except tk.TclError:
        return
    first = getattr(view.app, "_tasks_panel", None) is None
    view._ensure_tasks()
    panel = getattr(view.app, "_tasks_panel", None)
    if first and panel is not None and panel.board is not None and panel.board.empty:
        panel.set_filter(topic=ALL)  # the chat's topic has no cards: open on every topic
    refresh_list(view)
    paint(getattr(view.app, "_tasks_btn", None), True)


def close(view, _event=None):
    top = getattr(view, "_kanban", None)
    if top is not None:
        try:
            top.withdraw()
        except tk.TclError:
            pass
    paint(getattr(view.app, "_tasks_btn", None), False)
    return "break"


def refresh_list(view) -> None:
    """Redraw the open tasks and the archived ones only when they changed."""
    try:
        rows = open_tasks(view.app._chat_directory())
        gone = tasks_archive.archived(view.app._chat_directory())
    except (OSError, AttributeError, TypeError):
        rows, gone = [], []
    if (rows, gone) == view._kanban_rows:
        return
    view._kanban_rows = rows, gone
    text = view._kanban_text
    text.configure(state="normal")
    text.delete("1.0", "end")
    view._kanban_copy, view._kanban_reopen = {}, {}
    for row in rows:
        badge, color = STATUS_BADGES[row.column]
        title = row.title if len(row.title) <= TITLE_MAX else row.title[: TITLE_MAX - 1] + "…"
        button = tk.Button(text, text="Copy id", bg=_BG, fg=GOLD, activebackground=GOLD, activeforeground=_BG,
                           relief="flat", bd=0, padx=6, pady=0, font="DungeonBubble", cursor="hand2", takefocus=0)
        button.configure(command=lambda b=button, i=row.id: _copy(view, b, i))
        view._kanban_copy[row.id] = button
        text.insert("end", f"{badge} ", (row.column,))
        text.tag_configure(row.column, foreground=color)
        text.insert("end", f"{title}\n")
        text.window_create("end", window=button)
        text.insert("end", f"  {short(row.id)}\n", ("id",))
    if not rows:
        text.insert("end", "Nothing open: every task is done.\n", ("id",))
    if gone:
        text.insert("end", "Archived\n", ("head",))
    for row in gone:
        title = row.title if len(row.title) <= TITLE_MAX else row.title[: TITLE_MAX - 1] + "…"
        button = _small(text, "Reopen", lambda i=row.id: reopen(view, [i], open_card=True))
        view._kanban_reopen[row.id] = button
        text.insert("end", f"{title}\n", ("gone",))
        text.window_create("end", window=button)
        text.insert("end", "\n", ("id",))
    text.configure(state="disabled")


def _small(parent, label: str, command) -> tk.Button:
    return tk.Button(parent, text=label, command=command, bg=_BG, fg=GOLD, activebackground=GOLD, activeforeground=_BG,
                     relief="flat", bd=0, padx=6, pady=0, font="DungeonBubble", cursor="hand2", takefocus=0)


def archive_done(view) -> None:
    """Every done task to the archive in one click; Undo stays offered until it is used or the window rebuilds."""
    ids = tasks_archive.archive_done(view.app._chat_directory())
    view._kanban_batch = ids
    if ids:
        view._kanban_undo.configure(text=f"Undo ({len(ids)})")
        view._kanban_undo.pack(side="left", padx=(6, 0))
    _after_change(view, ids)


def undo(view) -> None:
    view._kanban_undo.pack_forget()
    reopen(view, view._kanban_batch)
    view._kanban_batch = []


def reopen(view, ids, open_card: bool = False) -> None:
    done = tasks_archive.reopen(view.app._chat_directory(), ids)
    _after_change(view, [])
    panel = getattr(view.app, "_tasks_panel", None)
    if open_card and done and panel is not None:
        panel.open_card(done[0])


def _after_change(view, archived_ids) -> None:
    panel = getattr(view.app, "_tasks_panel", None)
    if panel is not None:
        card = panel.card_panel.card if panel.card_panel.open else None
        if card is not None and card["id"] in archived_ids:
            panel.close_card()
        panel.refresh(force=True)
    refresh_list(view)


def open_room_card(app, topic: str) -> bool:
    """A vault task room's click: the Kanban with that task's card open (its kept notes in it)."""
    view = getattr(app, "dungeon", None)
    card_id = tasks_archive.room_card(app._chat_directory(), topic) if view is not None else None
    if card_id is None:
        return False
    open_window(view)
    panel = getattr(app, "_tasks_panel", None)
    if panel is not None:
        panel.open_card(card_id)
    return True


def short(card_id: str) -> str:
    """The id as shown; Copy id copies it whole."""
    return card_id if len(card_id) <= ID_SHOWN else card_id[:ID_SHOWN] + "…"


def _copy(view, button, card_id: str) -> None:
    root = view.app.root
    root.clipboard_clear()
    root.clipboard_append(card_id)
    button.configure(text="Copied")
    button.after(1200, lambda: button.winfo_exists() and button.configure(text="Copy id"))


def _build(view):
    root = view.app.root
    top = tk.Toplevel(root, bg=_BG)
    top.title("Tasks")
    top.minsize(760, 420)
    try:
        top.geometry(f"1180x700+{root.winfo_rootx() + 40}+{root.winfo_rooty() + 60}")
    except tk.TclError:
        pass
    side = tk.Frame(top, bg=_SIDE, width=LIST_W)
    side.pack(side="right", fill="y")
    side.pack_propagate(False)
    tk.Label(side, text="Open tasks", bg=_SIDE, fg=GOLD, font="DungeonTitle", anchor="w").pack(fill="x", padx=10,
                                                                                            pady=(8, 0))
    tk.Label(side, text="Copy id, then paste it in a Claude or Grok chat.", bg=_SIDE, fg=_DIM, font="DungeonBubble",
             anchor="w", justify="left", wraplength=LIST_W - 20).pack(fill="x", padx=10, pady=(0, 6))
    row = tk.Frame(side, bg=_SIDE)
    row.pack(fill="x", padx=10, pady=(0, 6))
    view._kanban_archive = tk.Button(row, text="Archive completed", command=lambda: archive_done(view), bg=GOLD,
                                     fg=_BG, activebackground=_INK, activeforeground=_BG, relief="flat", bd=0, padx=8,
                                     pady=1, font="DungeonText", cursor="hand2", takefocus=0)
    view._kanban_archive.pack(side="left")
    view._kanban_undo = _small(row, "Undo", lambda: undo(view))
    view._kanban_batch = []
    text = tk.Text(side, bg=_SIDE, fg=_INK, font="DungeonText", relief="flat", bd=0, wrap="word", cursor="arrow",
                   highlightthickness=0, padx=10, takefocus=0)
    text.tag_configure("id", foreground=_DIM, font="DungeonBubble", spacing3=10)
    text.tag_configure("head", foreground=GOLD, font="DungeonTitle", spacing1=8)
    text.tag_configure("gone", foreground=_DIM)
    text.pack(fill="both", expand=True)
    view._tasks = tk.Frame(top, bg=_BG)
    view._tasks.pack(side="left", fill="both", expand=True)
    view._kanban, view._kanban_text, view._kanban_rows, view._kanban_copy, view._kanban_reopen = top, text, None, {}, {}
    top.protocol("WM_DELETE_WINDOW", lambda: close(view))
    top.bind("<Escape>", lambda e: close(view) if e.widget is top or not _typing(e.widget) else None)
    top.bind(HOTKEY, lambda _e: _capture(view))
    _tick(view)
    return top


def _capture(view) -> str:
    """Ctrl+Space here too: the capture strip opens over the map, in front."""
    strip = getattr(view, "capture", None)
    if strip is None:
        return "break"
    view.app.root.lift()
    return strip.open()


def _typing(widget) -> bool:
    return isinstance(widget, (tk.Entry, tk.Text)) and str(widget.cget("state")) == "normal"


def _tick(view) -> None:
    if shown(view):
        refresh_list(view)
    try:
        view._kanban.after(EVERY_MS, lambda: _tick(view))
    except tk.TclError:
        return
