"""CHAT-BUBBLES.2: ``ChatStore``, the one reader and writer of a task chat: a vault room's ``chat.md`` or a board
card chat's channel log. Pure Python, no Tk; append only.

Both give the same ``Entry``. chat.md keeps today's format (``vault.chatlog``: ``### HH:MM · who``, a blank line,
the text); the channel keeps today's records (``events.append_channel``: ``user`` to ``<cli>:room`` and back, the
icon as the kind, one line per record). Text is data: redacted on write, never run.
"""

from __future__ import annotations

import json
import time
from dataclasses import asdict, dataclass
from pathlib import Path

from events import EventRejected, append_channel, channel_path
from redaction import redact
from vault import chatlog

CLIS = ("claude", "grok", "cursor")
NAMES = {"claude": "Claude", "grok": "Grok", "cursor": "Cursor"}
ROLES = ("owner", "cli", "app")
KINDS = ("speech", "tool", "note", "ok", "error")
OWNER = "You"
AGENT_ID = "room"
NOTE_LIMIT = 2000
READ_BYTES = 2 * 1024 * 1024
READ_LIMIT = 2000
_ICON = {"speech": "speech", "tool": "typing", "note": "warn", "ok": "ok", "error": "error"}
_KIND = {icon: kind for kind, icon in _ICON.items()}


@dataclass(frozen=True)
class Entry:
    """One chat message as both sources store it; ``ts`` is ``None`` where only the clock is kept (chat.md)."""

    who: str
    role: str
    text: str
    clock: str = ""
    ts: float | None = None
    cli: str = ""
    kind: str = "speech"

    def to_json(self) -> dict:
        return asdict(self)

    @classmethod
    def from_json(cls, data: dict) -> "Entry":
        ts = data.get("ts")
        return cls(who=str(data.get("who", ""))[:40], role=data.get("role") if data.get("role") in ROLES else "app",
                   text=str(data.get("text", "")), clock=str(data.get("clock", ""))[:5],
                   ts=float(ts) if isinstance(ts, (int, float)) and not isinstance(ts, bool) else None,
                   cli=data.get("cli") if data.get("cli") in CLIS else "",
                   kind=data.get("kind") if data.get("kind") in KINDS else "speech")


class ChatStore:
    """``ChatStore.md(path)`` for a vault room, ``ChatStore.channel(directory, room)`` for a board card's chat."""

    def __init__(self, source: str, path: Path | None, directory: Path | None = None, room: str = "") -> None:
        self.source, self._path, self.directory, self.room = source, path, directory, room

    @classmethod
    def md(cls, path: Path | str) -> "ChatStore":
        return cls("md", Path(path))

    @classmethod
    def channel(cls, directory: Path | str, room: str) -> "ChatStore":
        return cls("channel", None, Path(directory), room)

    @property
    def path(self) -> Path:
        return self._path if self._path is not None else channel_path(self.directory, self.room)

    def append(self, entry: Entry, when: float | None = None) -> None:
        """Add one entry at the end; nothing already there is rewritten."""
        text = redact(entry.text)
        if self.source == "md":
            chatlog.append(self._path, entry.who, text, when=entry.ts if when is None else when)
            return
        cli = entry.cli if entry.cli in CLIS else "claude"
        mine = entry.role == "owner"
        append_channel(self.directory, {
            "ts": time.time() if entry.ts is None else entry.ts, "channel": self.room, "kind": "msg",
            "from": "user" if mine else f"{cli}:{AGENT_ID}", "to": f"{cli}:{AGENT_ID}" if mine else "user",
            "icon": _ICON.get(entry.kind, "speech"), "note": text.replace("\n", " "),
            "name": OWNER if mine else NAMES[cli],
        }, note_limit=NOTE_LIMIT)

    def read(self, limit: int = READ_LIMIT) -> list[Entry]:
        """The newest ``limit`` entries, oldest first, from the newest 2 MiB."""
        found = self._read_md() if self.source == "md" else self._read_channel()
        return found[-limit:] if limit > 0 else []

    def _read_md(self) -> list[Entry]:
        out = []
        for clock, who, text in chatlog.tail(self._path, READ_LIMIT, max_bytes=READ_BYTES):
            text = "\n".join(line[1:] if line.startswith("\\#") else line for line in text.split("\n"))
            cli = who.lower() if who.lower() in CLIS else ""
            role = "owner" if who == OWNER else "cli" if cli else "app"
            out.append(Entry(who=who, role=role, text=text, clock=clock, cli=cli,
                             kind="speech" if role != "app" else "note"))
        return out

    def _read_channel(self) -> list[Entry]:
        try:
            path = self.path
            with open(path, "rb") as handle:
                handle.seek(max(0, path.stat().st_size - READ_BYTES))
                blob = handle.read(READ_BYTES)
        except (EventRejected, OSError):
            return []
        out = []
        for raw in blob.split(b"\n"):
            try:
                obj = json.loads(raw)
            except (ValueError, UnicodeDecodeError):
                continue
            entry = _from_record(obj, self.room) if isinstance(obj, dict) else None
            if entry is not None:
                out.append(entry)
        return out


def _from_record(obj: dict, room: str) -> Entry | None:
    sender, to, note, ts = obj.get("from"), obj.get("to"), obj.get("note"), obj.get("ts")
    if obj.get("channel") != room or not isinstance(note, str) or not isinstance(sender, str):
        return None
    ts = float(ts) if isinstance(ts, (int, float)) and not isinstance(ts, bool) else None
    clock = time.strftime("%H:%M", time.localtime(ts)) if ts is not None else ""
    if sender == "user" and isinstance(to, str) and to.split(":")[0] in CLIS and to.endswith(f":{AGENT_ID}"):
        return Entry(who=OWNER, role="owner", text=note, clock=clock, ts=ts)
    cli = sender.split(":")[0]
    if cli in CLIS and sender == f"{cli}:{AGENT_ID}":
        return Entry(who=NAMES[cli], role="cli", text=note, clock=clock, ts=ts, cli=cli,
                     kind=_KIND.get(obj.get("icon"), "speech"))
    return None
