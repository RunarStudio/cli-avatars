"""VAULT.2: the Foro. Task threads sorted by last activity (the note or its chat), with status and tags; a thread
is the note's text and its conversation. Reads frontmatter only (4 KB) to list; text is data, redacted. No Tk.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from events import sanitize_text
from redaction import redact
from vault import chatlog
from vault import store as files
from vault.board import chat_path, tags

LIMIT = 200
ACTIVE = "doing"
FLOOR = 3


@dataclass(frozen=True)
class Thread:
    path: Path
    title: str
    status: str
    tags: tuple[str, ...]
    project: str
    last: float


def _row(path: Path) -> Thread | None:
    try:
        last = path.stat().st_mtime
        meta = files.head(path).meta
    except (OSError, ValueError):
        return None
    try:
        last = max(last, chat_path(path).stat().st_mtime)
    except OSError:
        pass
    title = sanitize_text(redact(str(meta.get("title") or path.stem)), 120) or path.stem
    return Thread(path, title, str(meta.get("status") or "todo"), tuple(tags(meta.get("tags"))),
                  path.parent.parent.name, last)


def threads(root: Path | str, status: str | None = None, tag: str | None = None, limit: int = LIMIT) -> list[Thread]:
    """Threads newest activity first; ``status`` and ``tag`` (``#`` and case ignored) filter."""
    wanted = tags([tag])[0] if tag and tags([tag]) else None
    rows = [r for r in map(_row, files.tasks(root, limit)) if r is not None]
    rows = [r for r in rows if (not status or r.status == status) and (not wanted or wanted in r.tags)]
    return sorted(rows, key=lambda r: (-r.last, r.title))


def thread(path: Path | str, count: int = 50) -> tuple[Thread, str, list[tuple[str, str, str]]]:
    """``(row, body, entries)``: the note's body and the last ``count`` chat entries, redacted."""
    path = Path(path)
    row = _row(path) or Thread(path, path.stem, "todo", (), path.parent.parent.name, 0.0)
    try:
        body = files.read(path)[0].body
    except (OSError, ValueError):
        body = ""
    entries = [(at, who, redact(text)) for at, who, text in chatlog.tail(chat_path(path), count)]
    return row, redact(body), entries


def active(root: Path | str, limit: int = FLOOR) -> list[Thread]:
    """The active tasks (``doing``) that get a room on the floor, most recent first."""
    return threads(root, status=ACTIVE)[:limit]
