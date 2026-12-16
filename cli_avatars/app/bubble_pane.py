"""CHAT-BUBBLES.2: the room pane with bubbles in place of the CLI transcript, behind ``chat.bubbles`` (off by default).

Off, every method is ``RoomPane``'s, as on dev. On, the transcript ``Text`` gives way to ``BubbleView``, the chat
loads through ``ChatStore`` (a vault room's chat.md, else the room's channel) and every line becomes a
``ChatViewModel`` event: Daniel's prompt, the CLI's streaming bubble, its lines, its end. Stop in the bubble is the
pane's own ``stop``. Launching is untouched: a CLI still starts only from ``prepare`` on Enter or Send.
"""

from __future__ import annotations

import time
import tkinter as tk

from chat_context.store import ChatStore
from chat_context.view_model import ChatViewModel
from cli_avatars.app import tiers
from cli_avatars.app.chat_bubbles import BubbleView
from cli_avatars.app.chat_clis import COLORS, NAMES
from cli_avatars.app.room_pane import RoomPane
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

    def bubbles_on(self) -> bool:
        return self._view is not None and enabled(self.window._config())

    def mount(self, center, thread_wrap, composer, before) -> None:
        super().mount(center, thread_wrap, composer, before)
        self._text = self._term
        self._view = BubbleView(center, on_stop=self.stop)
        self._show()

    def refresh_flag(self) -> None:
        """Settings changed ``chat.bubbles``: swap the view and load the chat again."""
        self._show()
        self._reload()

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

    def _reload(self) -> None:
        if not self.bubbles_on():
            return super()._reload()
        if self.cli_target() is None:
            return None
        directory, view, vm = self.window.directory(), self._view, self._vm
        view.clear()
        vm.reset()
        task = task_chats.shown(directory, self.room_id)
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
            return super().prepare(prompt)
        request, _written = self._quiet(super().prepare, prompt)
        if request is not None:
            self._view.apply(self._vm.said(prompt))
        return request

    def started(self, request, process) -> None:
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
        if not self.bubbles_on():
            return super()._on_done(run, result)
        _out, written = self._quiet(super()._on_done, run, result)
        if run.room.room_id == self.room_id:
            notes = [text.strip().lstrip("✓").strip() for text, _tag in written if text.lstrip().startswith("✓")]
            self._view.apply(self._vm.done(run.cli, result.outcome, notes))
        return None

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
