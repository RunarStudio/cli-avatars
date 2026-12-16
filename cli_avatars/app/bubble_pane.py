"""CHAT-BUBBLES.2: the room pane with bubbles in place of the CLI transcript, behind ``chat.bubbles`` (off by default).

Off, every method is ``RoomPane``'s, as on dev. On, the transcript ``Text`` gives way to ``BubbleView``, the chat
loads through ``ChatStore`` (a vault room's chat.md, else the room's channel) and every line becomes a
``ChatViewModel`` event: Daniel's prompt, the CLI's streaming bubble, its lines, its end. Stop in the bubble is the
pane's own ``stop``. Launching is untouched: a CLI still starts only from ``prepare`` on Enter or Send.
CHAT-COMPOSER.3: with ``chat.index`` on, a task chat's send carries the retriever's block (only what this CLI session
was not sent yet) in place of the pack; once the CLI starts, its pieces join the session's sidecar and the «using»
line over the composer shows them. Off, the send's stdin is dev's.
CHAT-ATTACH.4: ``attach`` (``attach_pane.Attachments``) adds Attach, the room panel, the ``@`` list and the drop; a
fresh attachment and the ``@`` paths ride the next send first.
CHAT-CARD.5: ``card`` (``task_card.TaskCard``) turns a task chat into the dark task card: its plate in the header,
its rows folded into the CLI chip's menu, no pack and no task block over the bubbles.
CHAT-DIGEST.6: a task chat's send asks for one ``TASK digest:`` line; an ok turn's last one becomes the room's
latest digest. Once a turn ends, its pieces also join the sent set under the session id the CLI reported, so a
resumed Grok or Cursor session gets only the delta on its second turn too.
"""

from __future__ import annotations

import sqlite3
import time
import tkinter as tk

import sandbox
from chat_context import digest, rooms
from chat_context.store import ChatStore
from chat_context.view_model import ChatViewModel
from cli_avatars.app import tiers
from cli_avatars.app.attach_pane import Attachments
from cli_avatars.app.chat_bubbles import BubbleView
from cli_avatars.app.chat_clis import COLORS, NAMES
from cli_avatars.app.room_pane import RoomPane
from cli_avatars.app.task_card import TaskCard
from cli_avatars.app.using_line import UsingLine
from events import EventRejected
from registry import task_chats

KIND = {"reply": "speech", "tool": "tool", "ok": "ok", "error": "error", "note": "note"}


def enabled(config: object) -> bool:
    chat = config.get("chat") if isinstance(config, dict) else None
    return isinstance(chat, dict) and chat.get("bubbles") is True


def store_for(directory, config: object, room: str) -> ChatStore:
    """A vault task room's chat.md, the Atelier's journal of the day, else the room's channel log."""
    from vault import layout, room_folder

    root = tiers.vault_root(config)
    if root is not None and room == tiers.ATELIER:
        return ChatStore.md(layout.journal(root, time.strftime("%Y-%m-%d")))
    note = room_folder.find(root, room[len("task:"):]) if root is not None and room.startswith("task:") else None
    return ChatStore.md(room_folder.chat(note)) if note is not None else ChatStore.channel(directory, room)


class BubblePane(RoomPane):
    """``RoomPane`` whose transcript is drawn as bubbles while the flag is on; it re-reads the flag on every show."""

    def __init__(self, window, tools) -> None:
        super().__init__(window, tools)
        self._text = None
        self._view = None
        self._vm = ChatViewModel(NAMES, COLORS)
        self._capture: list | None = None
        self._using_line = None
        self._using: dict[str, dict] = {}
        self.attach = Attachments(self, store_for)
        self.card = TaskCard(self)

    def bubbles_on(self) -> bool:
        return self._view is not None and enabled(self.window._config())

    def mount(self, center, thread_wrap, composer, before) -> None:
        super().mount(center, thread_wrap, composer, before)
        self._text = self._term
        self._view = BubbleView(center, on_stop=self.stop)
        self._using_line = UsingLine(composer)
        self._using_before = before
        self.attach.mount(center, before)
        self.card.mount(center, composer)
        self._show()

    def refresh_flag(self) -> None:
        """Settings changed ``chat.bubbles`` or ``chat.index``: swap the view, the composer, load the chat again."""
        self._show()
        self._reload()
        refresh = getattr(self.window._entry, "refresh", None)
        if refresh is not None:
            refresh()

    def _show(self) -> None:
        if self._view is not None:
            want = self._view if self.bubbles_on() else self._text
            if self._term is not want:
                try:
                    self._term.pack_forget()
                except tk.TclError:
                    pass
                self._term = want
        super()._show()
        self._show_using()
        self.attach.show()
        card = getattr(self, "card", None)
        if card is not None:
            card.apply()

    def _paint(self) -> None:
        super()._paint()
        card = getattr(self, "card", None)
        if card is not None:
            card.paint()
        status = getattr(self.window, "_status", None)
        if status is not None and rooms.enabled(self.window._config()) and "the task's pack" in status.cget("text"):
            status.config(text=status.cget("text").replace("the task's pack", "the task's context"))

    def card_header(self, frame, topic) -> bool:
        """``ChatWindow``'s header hook: the dark card's plate while it is on."""
        return self.card.header(frame, topic)

    def _show_using(self) -> None:
        line = self._using_line
        if line is None:
            return
        event = self._using.get(self.room_id) if rooms.enabled(self.window._config()) else None
        try:
            if event is None:
                line.pack_forget()
            elif not line.winfo_manager():
                line.pack(fill="x", pady=(4, 0), before=self._using_before)
        except tk.TclError:
            return
        if event is not line.event:
            line.show(event)

    def _reload(self) -> None:
        if not self.bubbles_on():
            return super()._reload()
        if self.cli_target() is None:
            return None
        directory, view, vm = self.window.directory(), self._view, self._vm
        view.clear()
        vm.reset()
        task = "" if self.card.on else task_chats.shown(directory, self.room_id, pack=False)
        head = [[vm.note(task)]] if task else []
        view.load(head + vm.history(store_for(directory, self.window._config(), self.room_id).read()))
        run = self._runs.get(self.room_id)
        if run is not None:
            view.apply(vm.begin(run.cli))
            for text in run.texts:
                view.apply(vm.delta(run.cli, text))
        return None

    def prepare(self, prompt: str):
        if not self.bubbles_on():
            return self._with_context(super().prepare(prompt), prompt)
        request, _written = self._quiet(super().prepare, prompt)
        if request is not None:
            self._view.apply(self._vm.said(prompt))
        return self._with_context(request, prompt)

    def _with_context(self, request, prompt: str):
        """``chat.index`` on in a task room: the retriever's block (the session's delta) replaces the pack."""
        config = self.window._config()
        if request is None or not rooms.enabled(config):
            return request
        directory, sid = self.window.directory(), request.session_id or request.new_session_id
        try:
            found = rooms.build(directory, config, request.room_id, prompt, f"{request.cli}|{sid}" if sid else None,
                                self.attach.pinned(request.room_id, prompt))
        except (sqlite3.Error, OSError, ValueError, EventRejected):
            return request
        if found is None:
            return request
        footer = task_chats.FOOTER if task_chats.FOOTER in request.preamble else ""
        request.preamble = sandbox.line(directory, request.room_id) + found["text"] + "\n" + footer + digest.RULE
        request.context = found
        return request

    def started(self, request, process) -> None:
        self.attach.sent(request.room_id)
        found = getattr(request, "context", None)
        if found is not None:
            try:
                rooms.mark(found)
            except OSError:
                pass
            request.run.context = found
            self._using[request.room_id] = self._vm.using(found)
            self._show_using()
        if not self.bubbles_on():
            return super().started(request, process)
        _out, written = self._quiet(super().started, request, process)
        if request.room_id == self.room_id:
            for text, _tag in written:
                if "new session" in text:
                    self._view.apply(self._vm.note(text.strip(" …\n").replace(" is answering", " starts")))
            self._view.apply(self._vm.begin(request.cli))
        return None

    def _on_done(self, run, result) -> None:
        found = getattr(run, "context", None)
        if not self.bubbles_on():
            super()._on_done(run, result)
        else:
            _out, written = self._quiet(super()._on_done, run, result)
            if run.room.room_id == self.room_id:
                notes = [t.strip().lstrip("✓").strip() for t, _tag in written if t.lstrip().startswith("✓")]
                self._view.apply(self._vm.done(run.cli, result.outcome, notes))
        if found is not None:
            self._mark_learnt(run, found)
            self._digest(run, result)
        return None

    def _mark_learnt(self, run, found: dict) -> None:
        """The session id the CLI reported is known only now (a fresh one, or one other than the id the app named):
        what this message carried joins that session's sent set."""
        from cli_avatars.app import task_sessions

        try:
            sid = task_sessions.session(self.window.directory(), run.room.room_id, run.cli)
            key = f"{run.cli}|{sid}"
            if sid and (found["session"] is None or found["session"].id != f"{found['room']}|{key}"):
                rooms.mark(found, key)
        except (OSError, EventRejected):
            return

    def _digest(self, run, result) -> None:
        """CHAT-DIGEST.6: the turn's last ``TASK digest:`` line becomes the room's latest digest."""
        try:
            rooms.digest(self.window.directory(), self.window._config(), run.room.room_id, run.texts, result.outcome)
        except (sqlite3.Error, OSError, ValueError, EventRejected):
            return

    def _line(self, cli: str, text: str, tag: str) -> None:
        if not self.bubbles_on():
            return super()._line(cli, text, tag)
        if self._vm.streaming(cli) is None:
            self._view.apply(self._vm.begin(cli))
        self._view.apply(self._vm.delta(cli, text, KIND.get(tag, "speech")))
        return None

    def _write(self, text: str, tag: str) -> None:
        if self._capture is not None:
            self._capture.append((text, tag))
            return None
        if not self.bubbles_on():
            return super()._write(text, tag)
        if text.strip():
            self._view.apply(self._vm.note(text.strip(), "error" if tag == "error" else "note"))
        return None

    def _clear(self) -> None:
        if not self.bubbles_on():
            return super()._clear()
        self._view.clear()
        return None

    def _quiet(self, fn, *args):
        """Run a ``RoomPane`` step with its transcript lines kept aside; returns its result and those lines."""
        self._capture = []
        try:
            return fn(*args), self._capture
        finally:
            self._capture = None
