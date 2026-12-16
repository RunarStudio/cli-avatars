"""CHAT-ATTACH.4: ``@`` in the composer completes the room's own relative paths. Pure Python, no Tk.

The list is ``TASK.md``, ``chat.md``, ``tools.md`` and the files under ``resources/`` (no symlink followed, a few
levels deep): nothing absolute, nothing above the room. A path named with ``@`` rides the next send like a fresh
attachment (``mentioned``).
"""

from __future__ import annotations

import os
import re
from pathlib import Path

ROOM_FILES = ("TASK.md", "chat.md", "tools.md")
RESOURCES = "resources"
MAX_DEPTH = 3
MAX_PATHS = 400
SHOWN = 8
_TOKEN = re.compile(r"(?:^|(?<=\s))@([^\s@]*)$")
_MENTION = re.compile(r"(?:^|(?<=\s))@([^\s@]+)")


def room_paths(room: Path | str) -> list[str]:
    """The room's files as relative posix paths: its three files, then ``resources/`` sorted."""
    room = Path(room)
    if room.is_symlink() or not room.is_dir():
        return []
    out = [name for name in ROOM_FILES if (room / name).is_file() and not (room / name).is_symlink()]
    out += _walk(room / RESOURCES, RESOURCES, 0)
    return out[:MAX_PATHS]


def _walk(folder: Path, rel: str, depth: int) -> list[str]:
    if depth > MAX_DEPTH or folder.is_symlink() or not folder.is_dir():
        return []
    try:
        entries = sorted(os.scandir(folder), key=lambda e: (e.is_dir(follow_symlinks=False), e.name.lower()))
    except OSError:
        return []
    out = []
    for entry in entries:
        if entry.name.startswith(".") or entry.is_symlink():
            continue
        if entry.is_dir(follow_symlinks=False):
            out += _walk(Path(entry.path), f"{rel}/{entry.name}", depth + 1)
        elif entry.is_file(follow_symlinks=False):
            out.append(f"{rel}/{entry.name}")
    return out


def complete(text: str, cursor: int, paths: list[str]) -> tuple[int, list[str]] | None:
    """For the ``@word`` ending at ``cursor``: where its ``@`` is and the room paths it matches (at most ``SHOWN``);
    ``None`` when the cursor is not on an ``@`` word."""
    match = _TOKEN.search(text[:cursor])
    if match is None:
        return None
    typed = match.group(1).lower().replace("\\", "/")
    if typed.startswith("/") or ".." in typed or ":" in typed:
        return match.start(), []
    starts = [p for p in paths if p.lower().startswith(typed)]
    names = [p for p in paths if p not in starts and typed in p.lower()]
    return match.start(), (starts + names)[:SHOWN]


def pick(text: str, cursor: int, at: int, path: str) -> tuple[str, int]:
    """``text`` with the ``@word`` from ``at`` to ``cursor`` replaced by ``@path`` (a space after it unless one
    follows) and the cursor after it."""
    inserted = f"@{path}" + ("" if text[cursor:cursor + 1].isspace() else " ")
    return text[:at] + inserted + text[cursor:], at + len(inserted)


def mentioned(text: str, paths: list[str]) -> list[str]:
    """The room paths named with ``@`` in ``text``, in order, once; anything else is ignored."""
    known, out = set(paths), []
    for match in _MENTION.finditer(text):
        path = match.group(1).rstrip(".,;:!?)")
        if path in known and path not in out:
            out.append(path)
    return out
