"""BG.1: the Dungeon `x` asks Close or Minimize. Minimize keeps the app running.

The picker is a parchment panel inside the Dungeon, not a new window. RESOURCE-SAFETY: Minimize always iconifies,
so a running app is on the taskbar too, never only in the tray; the tray icon stays with the CLI count and RAM.
"""

from __future__ import annotations

import logging
import sys
import tkinter as tk
from dataclasses import replace

import text_fonts as fonts
from cli_avatars.app.config_file import save_config_with
from cli_avatars.app.tasks_card import EDGE, GOLD, INK, PAPER, PARCH, SOFT, WINE, WOOD, button
from cli_avatars.desktop.settings import desktop_settings, with_on_close

LABELS = {"ask": "Ask", "minimize": "Minimize (keeps running)", "quit": "Quit"}
NOTICE = "CLI Avatars is still running: on the taskbar, and the tray icon shows its CLIs and RAM."


def request_close(app) -> None:
    """``WM_DELETE_WINDOW``: ask, minimize or quit per ``desktop.on_close``.

    With desktop escape off (the MVP default) the X minimizes to the taskbar.
    It does not open the modal picker. Quit stays on the tray and the Menu.
    The picker still runs when escape is on and ``on_close`` is ``ask``.
    """
    choice = desktop_settings(getattr(app, "config", {})).on_close
    if choice == "quit":
        app._quit()
    elif choice == "minimize" or not getattr(app, "desktop_escape", False):
        minimize(app)
    elif picker(app) is None:
        app._close_picker = Picker(app)
    else:
        app._close_picker.focus_set()


def quit_app(app) -> None:
    """Hide every window first, then stop each part. A failing part never blocks the rest or the exit."""
    if getattr(app, "_quitting", False):
        return
    app._quitting = True
    _hide_all(app.root)
    chat = sys.modules.get("chat_window")
    steps = (
        getattr(getattr(app, "places", None), "save_now", None),
        getattr(getattr(app, "dungeon", None), "save_now", None),
        getattr(getattr(getattr(app, "scanner", None), "_events", None), "close", None),
        getattr(getattr(app, "_tray", None), "stop", None),
        getattr(chat, "stop_runs_on_quit", None),
    )
    for step in steps:
        try:
            if step:
                step()
        except Exception:
            logging.getLogger("cli_avatars.quit").exception("quit step failed")
    app.root.quit()


def _hide_all(widget) -> None:
    for child in widget.winfo_children():
        _hide_all(child)
    if isinstance(widget, (tk.Tk, tk.Toplevel)):
        try:
            widget.withdraw()
        except tk.TclError:
            pass


def picker(app):
    panel = getattr(app, "_close_picker", None)
    try:
        return panel if panel is not None and panel.winfo_exists() else None
    except tk.TclError:
        return None


def tray_ready(app) -> bool:
    return bool(getattr(getattr(app, "_tray", None), "visible", False))


def minimize(app) -> None:
    """Iconify to the taskbar; the app and its CLIs keep running. The first time, the tray says so."""
    pop = getattr(getattr(app, "dungeon", None), "_pop", None)
    if pop is not None:
        pop.withdraw()
    app.root.iconify()
    if tray_ready(app) and not getattr(app, "_close_noticed", False):
        app._close_noticed = True
        try:
            app._tray.notify(NOTICE, "Dungeon")
        except Exception:
            pass


def set_choice(app, choice: str) -> None:
    """Remember what the `x` does, in memory and in config.json."""
    app.config = with_on_close(getattr(app, "config", {}), choice)
    path = getattr(app, "_config_path", None)
    if path is not None:
        save_config_with(path, lambda parsed: with_on_close(parsed, choice))
    desktop = getattr(app, "desktop", None)
    if desktop is not None:
        try:
            app.desktop = replace(desktop, on_close=choice)
        except TypeError:
            pass
    var = getattr(app, "_on_close_var", None)
    if var is not None and var.get() != LABELS[choice]:
        var.set(LABELS[choice])


def mount_setting(app, parent) -> tk.StringVar:
    """Settings row "When I close the window: Ask / Minimize (keeps running) / Quit"."""
    bg, fg, sel, font = "#0d0d1a", "#aaccff", "#223366", fonts.face(9)
    current = desktop_settings(getattr(app, "config", {})).on_close
    var = tk.StringVar(parent, LABELS[current])
    app._on_close_var = var
    by_label = {label: key for key, label in LABELS.items()}

    def _save(*_args):
        choice = by_label.get(var.get())
        if choice is not None and choice != desktop_settings(getattr(app, "config", {})).on_close:
            set_choice(app, choice)

    var.trace_add("write", _save)
    row = tk.Frame(parent, bg=bg, pady=3)
    row.pack(fill="x", padx=12)
    tk.Label(row, text="When I close", bg=bg, fg=fg, font=font, width=18, anchor="w").pack(side="left")
    menu = tk.OptionMenu(row, var, *LABELS.values())
    menu.config(bg=sel, fg=fg, activebackground="#334477", activeforeground="white", font=font,
                highlightthickness=0, bd=0)
    menu["menu"].config(bg=sel, fg=fg, font=font)
    menu.pack(side="left")
    return var


def _running() -> int:
    chat = sys.modules.get("chat_window")
    try:
        return sum(1 for run in chat.room_tools().runs() if not run.queued) if chat else 0
    except Exception:
        return 0


def explain(running: int) -> str:
    """What each button does; Close names the CLIs it would stop."""
    stops = f"stops the {running} CLI{'s' if running != 1 else ''} it started" if running else "stops nothing else"
    return ("Minimize: the app keeps running. Your agents keep working,\n"
            "the window stays on the taskbar and the tray icon shows the CLIs and RAM.\n"
            f"Close: quits the app and {stops}.")


class Picker(tk.Frame):
    """Modal parchment panel centred on the Dungeon. Enter = Minimize, Esc = cancel."""

    def __init__(self, app) -> None:
        super().__init__(app.root, bg=WOOD)
        self.app = app
        self.remember = tk.BooleanVar(self, False)
        sheet = tk.Frame(self, bg=PARCH, highlightthickness=2, highlightbackground=EDGE)
        sheet.pack(padx=4, pady=4)
        head = tk.Frame(sheet, bg=WINE)
        head.pack(fill="x")
        tk.Label(head, text="Close CLI Avatars?", bg=WINE, fg=PAPER, font="DungeonTitle").pack(
            side="left", padx=10, pady=4)
        tk.Label(sheet, text=explain(_running()), bg=PARCH, fg=INK, font="DungeonText", justify="left").pack(
            anchor="w", padx=12, pady=(8, 4))
        tk.Checkbutton(sheet, text="Remember my choice (change it in Settings)", variable=self.remember,
                       bg=PARCH, fg=SOFT, activebackground=PARCH, selectcolor=PAPER, font="DungeonBubble",
                       highlightthickness=0, bd=0).pack(anchor="w", padx=10)
        row = tk.Frame(sheet, bg=PARCH)
        row.pack(fill="x", padx=12, pady=(8, 10))
        button(row, "Minimize (keep running)", lambda: self.choose("minimize"), bg=GOLD, fg=INK).pack(side="left")
        button(row, "Close the app", lambda: self.choose("quit")).pack(side="left", padx=(8, 0))
        tk.Label(row, text="Enter  Esc", bg=PARCH, fg=SOFT, font="DungeonBubble").pack(side="right")
        self.bind("<Return>", lambda _e: self._key("minimize"))
        self.bind("<KP_Enter>", lambda _e: self._key("minimize"))
        self.bind("<Escape>", lambda _e: self._key(None))
        self.place(relx=0.5, rely=0.5, anchor="center")
        self.lift()
        self.focus_set()
        try:
            self.grab_set()
        except tk.TclError:
            pass

    def _key(self, choice):
        if choice is None:
            self.close()
        else:
            self.choose(choice)
        return "break"

    def choose(self, choice: str) -> None:
        remember = bool(self.remember.get())
        self.close()
        if remember:
            set_choice(self.app, choice)
        if choice == "quit":
            self.app._quit()
        else:
            minimize(self.app)

    def close(self) -> None:
        try:
            self.grab_release()
            self.destroy()
        except tk.TclError:
            pass
        self.app._close_picker = None
