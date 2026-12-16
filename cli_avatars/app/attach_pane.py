"""CHAT-ATTACH.4: attachments in a task chat: the composer's Attach, the room panel, the ``@`` list and the drop.

On while a redesign flag is (``attach.enabled``) and the chat is a task room with a folder (a vault task room, a
board card: CHAT-CARD.5 makes a plain card's folder with its first file). A picked or dropped file is copied into
the room's ``resources/`` (``chat_context.attach``), indexed at once (only its chunks, ``rooms.add``), shown as your
card «saved in resources/», kept in the chat as one line (``attach.note``), marked «new» in the room panel, and
rides the next send first (``pinned``), like a path named with ``@``. Rejections are said in the chat. Off, nothing
here shows, listens or copies. Nothing is opened as anything but bytes, nothing is run.
"""

from __future__ import annotations

import sqlite3
import tkinter as tk
from pathlib import Path
from tkinter import filedialog

from chat_context import attach, mentions, rooms
from chat_context.store import Entry
from cli_avatars.app import attach_art as look
from cli_avatars.app import win_drop
from cli_avatars.app.mention_list import MentionList
from cli_avatars.app.room_files import WIDTH, RoomFiles
from events import EventRejected

WIDE = 700
MAX_FILES = 20
BTN_BG, BTN_LIT = "#1b1620", "#2a1e2c"


class Attachments:
    """One per ``BubblePane``; ``store_for(directory, config, room)`` is its chat's ``ChatStore``; ``pick_files`` (a
    probe's stand-in for the file dialog) returns paths."""

    def __init__(self, pane, store_for) -> None:
        self.pane, self.store_for = pane, store_for
        self.pick_files = None
        self.button = self.panel = self.files_btn = self.mentions = self.center = None
        self.opened = False
        self.fresh: dict[str, list[str]] = {}
        self.new: dict[str, set[str]] = {}
        self._where: dict[str, Path | None] = {}
        self._drop = None

    def mount(self, center, text_row) -> None:
        self.center = center
        self.button = tk.Canvas(text_row, width=30, height=28, bg=BTN_BG, highlightthickness=1,
                                highlightbackground=look.GOLD_DIM, cursor="hand2")
        self.button.create_image(15, 14, image=look.icon(self.button, "clip", 2), anchor="center")
        self.button.bind("<Button-1>", lambda _e: self.pick())
        self.button.bind("<Enter>", lambda _e: self.button.config(bg=BTN_LIT, highlightbackground=look.GOLD))
        self.button.bind("<Leave>", lambda _e: self.button.config(bg=BTN_BG, highlightbackground=look.GOLD_DIM))
        self.files_btn = self.pane._small(self.pane.window._to_btn.master, "Files", self.toggle)
        self.files_btn.pack_forget()
        self.panel = RoomFiles(center, on_attach=self.pick)
        box = self.pane.window._entry
        if hasattr(box, "keyhook"):
            self.mentions = MentionList(box, self.paths)
        center.bind("<Configure>", lambda _e: self.layout(), add="+")

    def config(self) -> dict:
        return self.pane.window._config()

    def where(self) -> Path | None:
        """The shown room's folder (not made), or ``None``: flag off, not a task chat, no vault note."""
        pane = self.pane
        if not attach.enabled(self.config()) or pane.cli_target() is None:
            return None
        room = pane.room_id
        if room not in self._where:
            try:
                found = rooms.folder(pane.window.directory(), self.config(), room, make=False)
            except (OSError, ValueError, EventRejected):
                found = None
            self._where[room] = found[1] if found is not None else None
        return self._where[room]

    def paths(self) -> list[str]:
        folder = self.where()
        return mentions.room_paths(folder) if folder is not None else []

    def show(self) -> None:
        """The pane changed room, target or flag: show or hide the button and the panel, refresh the panel."""
        if self.panel is None:
            return
        if self.where() is not None and self._drop is None:
            self._drop = win_drop.install(self.center, self.dropped) or False
        self.layout()
        self.refresh()

    def layout(self) -> None:
        if self.panel is None:
            return
        on = self.where() is not None
        try:
            wide = self.center.winfo_width() >= WIDE
            if on:
                self.button.pack(side="right", padx=(0, 6), anchor="s")
            else:
                self.button.pack_forget()
                if self.mentions is not None:
                    self.mentions.close()
            if on and wide:
                self.files_btn.pack_forget()
                self.panel.place_forget()
                if self.panel.winfo_manager() != "pack":
                    self.panel.pack(side="right", fill="y", padx=(0, 6), pady=6, after=self.pane.window._header)
                return
            self.panel.pack_forget()
            if on:
                self.files_btn.pack(side="right", padx=1)
            else:
                self.files_btn.pack_forget()
            if on and self.opened:
                self.panel.place(in_=self.center, relx=1.0, x=-14, y=self.pane.window._header.winfo_height() + 6,
                                 anchor="ne", width=WIDTH)
                self.panel.lift()
            else:
                self.panel.place_forget()
        except tk.TclError:
            return

    def toggle(self) -> None:
        self.opened = not self.opened
        self.layout()
        self.refresh()

    def refresh(self) -> None:
        folder = self.where()
        if folder is None or not self.panel.winfo_manager():
            return
        stats = None
        if rooms.enabled(self.config()):
            try:
                stats = rooms.stats(self.pane.window.directory(), self.config(), self.pane.room_id)
            except (sqlite3.Error, OSError, ValueError, EventRejected):
                stats = None
        self.panel.show(mentions.room_paths(folder), self.new.get(self.pane.room_id, set()), stats,
                        win_drop.available())

    def pick(self) -> None:
        if self.where() is None:
            return
        paths = (self.pick_files or self._ask)()
        if paths:
            self.attach_files(list(paths))

    def _ask(self) -> tuple:
        kinds = " ".join(f"*{t}" for t in sorted(attach.TYPES))
        try:
            return filedialog.askopenfilenames(parent=self.center.winfo_toplevel(), title="Attach to this room",
                                               filetypes=[("Text, data, images, PDF", kinds)])
        except tk.TclError:
            return ()

    def dropped(self, paths: list[str], x: int, y: int) -> bool:
        """A drop on the window: taken when it fell on this chat while attachments are on."""
        c = self.center
        try:
            inside = c.winfo_viewable() and c.winfo_rootx() <= x < c.winfo_rootx() + c.winfo_width() \
                and c.winfo_rooty() <= y < c.winfo_rooty() + c.winfo_height()
        except tk.TclError:
            return False
        if not inside or self.where() is None:
            return False
        c.after_idle(lambda: self.attach_files(paths))
        return True

    def attach_files(self, paths: list[str]) -> list[attach.Attached]:
        """Copy each file into the room's resources/; the ones that made it."""
        pane, config = self.pane, self.config()
        if self.where() is None:
            return []
        directory, room = pane.window.directory(), pane.room_id
        try:
            places = rooms.folder(directory, config, room)
        except (OSError, ValueError, EventRejected):
            places = None
        if places is None:
            pane._write("Not attached: this chat has no room folder.\n", "error")
            return []
        done = []
        for raw in paths[:MAX_FILES]:
            name = Path(raw).name
            try:
                found = attach.attach(raw, places[1], limit=attach.limit(config))
            except attach.Rejected as why:
                pane._write(f"Not attached: {name}. {why}\n", "error")
                continue
            except OSError:
                pane._write(f"Not attached: {name} could not be copied.\n", "error")
                continue
            done.append(found)
            self._keep(room, found)
        if len(paths) > MAX_FILES:
            pane._write(f"Only the first {MAX_FILES} files were attached.\n", "error")
        self.refresh()
        return done

    def _keep(self, room: str, found: attach.Attached) -> None:
        pane = self.pane
        try:
            self.store_for(pane.window.directory(), self.config(), room).append(
                Entry(who="You", role="owner", text=attach.note(found)))
        except (OSError, EventRejected):
            pass
        if pane.bubbles_on():
            pane._view.apply(pane._vm.attached(found.name, found.size))
        else:
            pane._write(f"📎 {found.name} saved in resources/ · {attach.size_label(found.size)}\n", "ok")
        self.new.setdefault(room, set()).add(found.rel)
        if found.rel not in self.fresh.setdefault(room, []):
            self.fresh[room].append(found.rel)
        try:
            rooms.add(pane.window.directory(), self.config(), room, found.rel)
        except (sqlite3.Error, OSError, ValueError, EventRejected):
            pass

    def pinned(self, room: str, prompt: str) -> list[str]:
        """What rides this send first: the files attached since the last one, then the paths named with ``@``."""
        named = mentions.mentioned(prompt, self.paths()) if room == self.pane.room_id else []
        return list(dict.fromkeys(self.fresh.get(room, []) + named))

    def sent(self, room: str) -> None:
        self.fresh.pop(room, None)

