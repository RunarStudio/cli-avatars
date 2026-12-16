"""CHAT-CARD.5: the task chat as one dark card, behind the redesign flags (``chat.bubbles`` or ``chat.index``).

With a flag on and a CLI picked in a task chat (a board card's chat or a vault task room), the chat's header becomes
the card's plate: its crest, the task's title in pixel gold, where it stands, the project and topic, the state tag
and the CLI chip («Claude · plan ▾»). The chip's menu holds what the Run, session and copy rows held (the CLI, the
mode, the folder, New session, Stop, Ask a bot, What would be sent, Copy context): each entry is the hidden
button's own label, state and command, so nothing here starts a CLI. The card then shows the bubbles, the «using»
line, the composer and the room panel, in the dungeon colours (``dark_skin``). The pack's satchel and the task block
over the transcript are gone: the old pins ride as pinned notes. Flag off, or any other room, the chat is dev's.
"""

from __future__ import annotations

import time
import tkinter as tk

import text_fonts as fonts
from chat_context import composer, rooms
from cli_avatars.app import card_art as art
from cli_avatars.app import dark_skin
from cli_avatars.app.attach_pane import WIDE
from cli_avatars.app.chat_clis import INBOX, NAMES
from events import EventRejected

HEAD_S = 1.0
NARROW = 640
PAD = 14


class TaskCard:
    """One per ``BubblePane``; ``header(frame)`` draws the plate, ``apply()`` follows the room, target and flag."""

    def __init__(self, pane) -> None:
        self.pane = pane
        self.on = False
        self.head: dict | None = None
        self.canvas: tk.Canvas | None = None
        self.menu: tk.Menu | None = None
        self.center = self.composer = None
        self._room: str | None = None
        self._next = 0.0
        self._hidden: list = []
        self._kept: dict = {}
        self._sig: tuple | None = None
        self._title: tuple | None = None

    def mount(self, center, composer_frame) -> None:
        self.center, self.composer = center, composer_frame
        self.on, self._hidden, self._kept, self.canvas = False, [], {}, None

    def info(self, force: bool = False) -> dict | None:
        """The header's task (``rooms.card_head``), read at most once a second per room."""
        pane, now = self.pane, time.monotonic()
        if force or pane.room_id != self._room or now >= self._next:
            self._room, self._next = pane.room_id, now + HEAD_S
            try:
                self.head = rooms.card_head(pane.window.directory(), pane.window._config(), pane.room_id)
            except (EventRejected, OSError, ValueError):
                self.head = None
        return self.head

    def active(self) -> bool:
        pane = self.pane
        return composer.enabled(pane.window._config()) and pane.cli_target() is not None and self.info() is not None

    def apply(self) -> None:
        """Enter or leave card mode as the room, target or flag says; recolour what was made since."""
        if self.center is None:
            return
        on = self.active()
        if on != self.on:
            self.on = on
            self._rows(on)
            if not on:
                dark_skin.unskin(self._kept)
                self.pane._pin_refresh(force=True)
            self._header()
        if on:
            dark_skin.skin(self.center, dark_skin.CHAT, self._kept)
        self.paint()

    def header(self, frame, _topic=None) -> bool:
        """``ChatWindow``'s header hook: the plate in ``frame`` while the card is on; ``False`` leaves dev's."""
        if not self.on:
            self.canvas = None
            return False
        c = self.canvas = tk.Canvas(frame, height=56, bg=art.PLATE, highlightthickness=0, bd=0)
        c.pack(fill="x")
        self.small, self.bold = fonts.tk_font(c, 8), fonts.tk_font(c, 9, "bold")
        c.bind("<Configure>", lambda _e: self.paint(force=True))
        for tag, action in (("chip", self.open_menu), ("files", lambda _e: self.pane.attach.toggle())):
            c.tag_bind(tag, "<Button-1>", action)
            c.tag_bind(tag, "<Enter>", lambda _e: c.config(cursor="hand2"))
            c.tag_bind(tag, "<Leave>", lambda _e: c.config(cursor=""))
        self._sig = None
        self.paint(force=True)
        return True

    def paint(self, force: bool = False) -> None:
        c, pane = self.canvas, self.pane
        if c is None or not self.on:
            return
        try:
            width = c.winfo_width()
            if pane._pin_box is not None and pane._pin_box.winfo_manager():
                pane._pin_box.pack_forget()  # where we are rides in the plate
        except tk.TclError:
            return
        if width < 40:
            return
        head, room = self.info() or {}, pane._room()
        target = pane.cli_target() or ""
        mode = room.permission_mode if room is not None and target == "claude" else ""
        files = pane.attach.where() is not None and pane.attach.center.winfo_width() < WIDE
        sig = (width, tuple(sorted(head.items())), target, mode, files, pane.attach.opened)
        if sig == self._sig and not force:
            return
        self._sig = sig
        self._draw(c, width, head, f"{NAMES.get(target, target)}{f' · {mode}' if mode else ''} ▾", files)

    def _draw(self, c: tk.Canvas, width: int, head: dict, chip: str, files: bool) -> None:
        """Wide: the title beside the tags, where we are and the project under it. Narrow: title, where we are, then
        the project and the tags on their own row."""
        crest, narrow = art.crest(c, 3), width < NARROW
        left, line = PAD + crest.width() + 12, self.bold.metrics("linespace") + 8
        state = head.get("state") or "open"
        tags = self.bold.measure(chip) + 22 + 8 + self.small.measure(state) + 30
        tags += (self.bold.measure("Files") + 22 + 10) if files else 0
        photo = self._title_photo(c, head.get("title", ""), width - left - PAD - (0 if narrow else tags + 24))
        title_h = photo.height() if photo is not None else self.bold.metrics("linespace") * 2
        meta = " · ".join(x for x in (head.get("project"), head.get("topic")) if x)
        summary = f"where we are · {head['summary']}" if head.get("summary") else ""
        second = 10 + max(title_h, 0 if narrow else line) + 6
        tags_y = second + (self.small.metrics("linespace") + 8 if summary else 0) if narrow else 10
        bottom = tags_y + line if narrow else second + (self.small.metrics("linespace") if summary or meta else 0)
        height = max(crest.height() + 24, bottom + 14)
        c.delete("all")
        c.configure(height=height)
        art.plate(c, width, height)
        c.create_image(PAD, 12 if narrow else (height - 3 - crest.height()) // 2, image=crest, anchor="nw")
        if photo is not None:
            c.create_image(left, 10, image=photo, anchor="nw")
        else:
            c.create_text(left, 10, text=head.get("title", ""), anchor="nw", font=self.bold, fill=art.GOLD)
        x = width - PAD
        x = art.chip(c, x, tags_y, chip, self.bold) - 8
        x = art.badge(c, x, tags_y, state, self.small) - 10
        if files:
            x = art.chip(c, x, tags_y, "Files", self.bold, self.pane.attach.opened, "files") - 10
        meta_room = (x - left - 8) if narrow else min(self.small.measure(meta), (width - left - PAD) // 3)
        if meta and meta_room > 40:
            mx, my = (x, tags_y + line // 2) if narrow else (width - PAD, second + self.small.metrics("linespace") // 2)
            c.create_text(mx, my, text=_fit(self.small, meta, meta_room), anchor="e", font=self.small,
                          fill=art.MUTED)
        if summary:
            room = width - left - PAD - (0 if narrow or not meta else meta_room + 24)
            c.create_text(left, second, text=_fit(self.small, summary, room), anchor="nw", font=self.small,
                          fill=art.MUTED)

    def _title_photo(self, c: tk.Canvas, title: str, room: int):
        key = (title, room // 8)
        if self._title is None or self._title[0] != key:
            self._title = (key, art.title_image(c, title, max(60, room)))
        return self._title[1]

    def open_menu(self, event=None) -> tk.Menu | None:
        """The chip's menu: the CLIs, then the hidden rows' buttons as they stand (label, state, command)."""
        pane = self.pane
        if self.canvas is None:
            return None
        menu = tk.Menu(self.canvas, tearoff=0, bg=art.MENU_BG, fg=art.INK, activebackground=art.CHIP_FILL,
                       activeforeground=art.GOLD, disabledforeground="#5b5061", font=fonts.face(9), relief="flat")
        for key, chip in pane.chips.items():
            label = "Inbox · no CLI" if key == INBOX else NAMES.get(key, key)
            menu.add_command(label=("● " if chip.lit else "   ") + label, command=lambda k=key: pane.pick_target(k),
                             foreground=art.INK if chip.enabled else "#5b5061")
        menu.add_separator()
        for button in self.buttons():
            text = button.cget("text")
            if button is pane._mode_btn:
                text = f"Mode: {text} · switch"
            elif button is pane._folder_btn and text != "Folder…":
                text = f"Folder: {text}"
            menu.add_command(label=text, command=button.invoke, state=button.cget("state"))
        self.menu = menu
        if event is not None:
            menu.tk_popup(event.x_root, event.y_root)
        return menu

    def buttons(self) -> list:
        """The hidden rows' buttons, in menu order: session controls, then the context copies."""
        pane = self.pane
        session = [pane._mode_btn, pane._folder_btn, pane._new_btn, pane._stop_btn, pane._ask_btn]
        copies = [w for w in pane.window._to_btn.master.winfo_children()
                  if isinstance(w, tk.Button) and w is not pane.window._to_btn and w is not pane.attach.files_btn
                  and w.winfo_manager()]
        return [b for b in session if b is not None] + copies[::-1]

    def _rows(self, on: bool) -> None:
        """Hide the To, Run and session rows (their buttons live in the chip's menu); put them back in place."""
        pane = self.pane
        rows = [pane.window._to_btn.master, pane._stop_btn.master]
        if pane.chips:
            rows.append(next(iter(pane.chips.values())).master)
        try:
            if on:
                order = self.composer.pack_slaves()
                self._hidden = [(r, r.pack_info(), order) for r in order if r in rows]
                for row, *_ in self._hidden:
                    row.pack_forget()
                return
            for row, info, order in reversed(self._hidden):
                info.pop("in", None)
                after = next((x for x in order[order.index(row) + 1:] if x.winfo_manager() == "pack"), None)
                row.pack(**info, **({"before": after} if after is not None else {}))
        except tk.TclError:
            pass
        self._hidden = []

    def _header(self) -> None:
        window = self.pane.window
        try:
            directory = window.directory()
            window._render_header(window._topic_record(directory), directory)
        except (tk.TclError, AttributeError, EventRejected, OSError):
            return


def _fit(font, text: str, room: int) -> str:
    if font.measure(text) <= room:
        return text
    while text and font.measure(text + "…") > room:
        text = text[:-1]
    return text.rstrip() + "…"
