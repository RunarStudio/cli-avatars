"""CHAT-INDEX.1 in the chat dock: «What would be sent», a read-only look at what the context index finds.

Shown only while ``chat.index`` is on (Settings › Chat). It reads the composer's text as the message, asks
``chat_context.rooms.preview`` and shows the block with its sources; it sends, marks and starts nothing.
"""

from __future__ import annotations

import sqlite3
import tkinter as tk

import text_fonts as fonts
from events import EventRejected

BG, PANEL, INK, META, EDGE, GOLD = "#0d0d1a", "#08080f", "#e8e6f4", "#9a98b8", "#7a1f3d", "#ffcf4a"
TITLE = "What would be sent"
NONE = "No task here: Copy context gives this room as before."


def result(pane) -> dict | None:
    """The retriever's block for the room and the composer's text, or ``None`` (flag off, not a task room)."""
    from chat_context import rooms

    window = pane.window
    try:
        prompt = window._entry.get() if window._entry is not None else ""
    except tk.TclError:
        prompt = ""
    try:
        return rooms.preview(window.directory(), window._config(), pane.room_id, prompt)
    except (sqlite3.Error, OSError, ValueError, EventRejected):
        return None


def sync(pane) -> None:
    """Show the button while the flag is on, hide it while it is off."""
    from chat_context import rooms

    button = getattr(pane, "_preview_btn", None)
    if button is None:
        return
    try:
        if rooms.enabled(pane.window._config()):
            if not button.winfo_manager():
                button.pack(side="right", padx=1)
        elif button.winfo_manager():
            button.pack_forget()
    except tk.TclError:
        return


def summary(found: dict) -> str:
    kinds = sorted({item["kind"] for item in found["items"]})
    return (f"{len(found['items'])} pieces · {found['chars']}/{found['budget']} characters"
            + (f" · {found['dropped']} left out" if found["dropped"] else "")
            + f" · {'FTS5' if found['fts'] else 'simple search'}" + (f" · {', '.join(kinds)}" if kinds else ""))


def show(pane):
    """Open (or refresh) the read-only window; returns it, or ``None`` when there is nothing to show."""
    found = result(pane)
    if found is None:
        pane._status(NONE)
        return None
    old = getattr(pane, "_preview_win", None)
    if old is not None:
        try:
            old.destroy()
        except tk.TclError:
            pass
    win = tk.Toplevel(pane.window.master, bg=BG)
    win.title(TITLE)
    win.geometry("620x520")
    band = tk.Frame(win, bg=EDGE)
    band.pack(fill="x")
    tk.Label(band, text=fonts.caps(TITLE), bg=EDGE, fg=GOLD, font=fonts.face(9, "bold")).pack(side="left", padx=8,
                                                                                             pady=3)
    tk.Label(band, text="read only", bg=EDGE, fg=INK, font=fonts.face(8)).pack(side="right", padx=8)
    win.info = tk.Label(win, text=summary(found), bg=BG, fg=META, font=fonts.face(8), anchor="w", justify="left")
    win.info.pack(fill="x", padx=8, pady=(4, 2))
    sources = "\n".join(f"{item['path'].lstrip('@')} · {item['kind']} · {item['score']:.2f}"
                        for item in found["items"]) or "only the task header and its last digest"
    tk.Label(win, text=sources, bg=BG, fg=INK, font=fonts.face(8), anchor="w", justify="left").pack(fill="x", padx=8)
    text = tk.Text(win, bg=PANEL, fg=INK, font=fonts.face(9), wrap="word", relief="flat", padx=8, pady=6,
                   highlightthickness=1, highlightbackground=EDGE)
    text.insert("1.0", found["text"])
    text.config(state="disabled")
    text.pack(fill="both", expand=True, padx=8, pady=(4, 8))
    win.text, win.found = text, found
    pane._preview_win = win
    return win
