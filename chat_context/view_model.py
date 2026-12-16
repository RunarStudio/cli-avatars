"""CHAT-BUBBLES.2: ``ChatViewModel``, the task chat as plain JSON events. Pure Python, no Tk.

The Tk bubbles render these events and nothing else; the phone page (CHAT-MOBILE.7, ``webui.chat_page``) reads
the same ones.

- ``message``: ``id``, ``role`` (owner, cli, app), ``cli``, ``who``, ``clock``, ``color``, ``parts``
  (``kind`` speech, tool, note, ok, error and ``text``), ``streaming``.
- ``delta``: one more ``part`` for the open bubble ``id`` of a CLI.
- ``done``: the open bubble ``id`` closes with ``outcome`` (ok, error, stopped, timeout) and ``notes``.
- ``using_changed``: what the last message carried (CHAT-COMPOSER.3, ``chat_context.using``): ``line`` (labels),
  ``items`` (source, label, kind, terms, chars), ``chars``, ``budget``, ``skipped``, ``fts``.
- ``attached``: ``id``, ``name``, ``size``, ``where``, ``clock`` (CHAT-ATTACH.4: a file copied into the room's
  ``resources/``; the stored chat keeps it as ``attach.note``'s line and ``history`` reads it back as this event).

Every text is redacted and capped; it is data, never run.
"""

from __future__ import annotations

import time

from chat_context import attach, using
from chat_context.store import Entry
from redaction import redact

CHUNK = 40
TEXT_LIMIT = 40_000
SLICE = 2000
OWNER_COLOR = "#e8b04a"
APP_COLOR = "#9a90a8"
_ENDS = ("ok", "error")


def _clean(text: object) -> str:
    return redact(str(text))[:TEXT_LIMIT]


class ChatViewModel:
    """Turns store entries and a running CLI's lines into events; remembers each CLI's open (streaming) bubble."""

    def __init__(self, names: dict, colors: dict, clock=None) -> None:
        self._names, self._colors = names, colors
        self._clock = clock or (lambda: time.strftime("%H:%M"))
        self._seq = 0
        self._open: dict[str, str] = {}

    def reset(self) -> None:
        self._open.clear()

    def streaming(self, cli: str) -> str | None:
        return self._open.get(cli)

    def history(self, entries: list[Entry], chunk: int = CHUNK) -> list[list[dict]]:
        """The stored chat as ``message`` events, oldest first, a CLI's turn in one bubble, in chunks of ``chunk``."""
        messages: list[dict] = []
        for entry in entries:
            found = attach.parse_note(entry.text) if entry.role == "owner" else None
            if found is not None:
                messages.append(self.attached(*found, clock=entry.clock or ""))
                continue
            last = messages[-1] if messages else None
            if (entry.role == "cli" and last is not None and last.get("role") == "cli" and last["cli"] == entry.cli
                    and last["parts"][-1]["kind"] not in _ENDS):
                self._add(last, entry.kind, entry.text)
                continue
            messages.append(self._message(entry.role, entry.cli, entry.who, entry.clock or "",
                                          [{"kind": entry.kind, "text": _clean(entry.text)}]))
        size = max(1, chunk)
        return [messages[at:at + size] for at in range(0, len(messages), size)]

    def said(self, text: str, clock: str | None = None) -> dict:
        return self._message("owner", "", "You", clock or self._clock(), [{"kind": "speech", "text": _clean(text)}])

    def note(self, text: str, kind: str = "note", clock: str | None = None) -> dict:
        """An app line (a new session, a refusal) as its own small message."""
        return self._message("app", "", "App", clock or self._clock(), [{"kind": kind, "text": _clean(text)}])

    def begin(self, cli: str, clock: str | None = None, note: str = "") -> dict:
        """The CLI's streaming bubble; it stays open until ``done``."""
        event = self._message("cli", cli, self._names.get(cli, cli), clock or self._clock(), [], streaming=True)
        event["note"] = _clean(note)
        self._open[cli] = event["id"]
        return event

    def delta(self, cli: str, text: str, kind: str = "speech") -> dict | None:
        ident = self._open.get(cli)
        if ident is None:
            return None
        return {"type": "delta", "id": ident, "part": {"kind": kind, "text": _clean(text)}}

    def done(self, cli: str, outcome: str, notes=()) -> dict | None:
        ident = self._open.pop(cli, None)
        if ident is None:
            return None
        return {"type": "done", "id": ident, "outcome": str(outcome), "notes": [_clean(n) for n in notes]}

    def using(self, found: dict) -> dict:
        return {"type": "using_changed", **using.summary(found)}

    def attached(self, name: str, size: int, where: str = "resources/", clock: str | None = None) -> dict:
        self._seq += 1
        return {"type": "attached", "id": f"a{self._seq}", "name": _clean(name), "size": int(size), "where": where,
                "clock": self._clock() if clock is None else clock}

    def _message(self, role: str, cli: str, who: str, clock: str, parts: list, streaming: bool = False) -> dict:
        self._seq += 1
        color = OWNER_COLOR if role == "owner" else self._colors.get(cli, APP_COLOR)
        return {"type": "message", "id": f"m{self._seq}", "role": role, "cli": cli, "who": who, "clock": clock,
                "color": color, "parts": parts, "streaming": streaming}

    @staticmethod
    def _add(message: dict, kind: str, text: str) -> None:
        last = message["parts"][-1]
        if kind == "speech" and last["kind"] == "speech":
            joint = "" if len(last["text"]) == SLICE else "\n"
            last["text"] = (last["text"] + joint + _clean(text))[:TEXT_LIMIT]
        else:
            message["parts"].append({"kind": kind, "text": _clean(text)})
