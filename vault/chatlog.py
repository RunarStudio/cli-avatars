"""VAULT.1: a chat kept as .md, append-only. ``tail`` reads at most the last 64 KB. No Tk.

One entry = ``### HH:MM · <who>``, a blank line, the text, a blank line. A text line that starts with ``#`` gets a
backslash so it never reads as an entry heading.
"""

from __future__ import annotations

import re
import time
from pathlib import Path

TAIL_BYTES = 64 * 1024
TEXT_LIMIT = 40_000
_HEAD = re.compile(r"^### (\d{2}:\d{2}) · (.{1,40})$")


def append(path: Path | str, who: str, text: str, when: float | None = None) -> None:
    """Add one entry at the end; a new file starts with ``# <stem>``. Never rewrites what is there."""
    path = Path(path)
    stamp = time.strftime("%H:%M", time.localtime(time.time() if when is None else when))
    who = " ".join(str(who).split())[:40] or "?"
    body = "\n".join(("\\" + line if line.startswith("#") else line)
                     for line in str(text)[:TEXT_LIMIT].replace("\r\n", "\n").split("\n")).strip("\n")
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "a", encoding="utf-8", newline="\n") as handle:
        if handle.tell() == 0:
            handle.write(f"# {path.stem}\n\n")
        handle.write(f"### {stamp} · {who}\n\n{body}\n\n")


def tail(path: Path | str, count: int = 20, max_bytes: int = TAIL_BYTES) -> list[tuple[str, str, str]]:
    """The last ``count`` entries as ``(HH:MM, who, text)``, oldest first, from the last ``max_bytes``."""
    try:
        with open(path, "rb") as handle:
            handle.seek(0, 2)
            size = handle.tell()
            handle.seek(max(0, size - max_bytes))
            data = handle.read(max_bytes)
    except OSError:
        return []
    lines = data.decode("utf-8", errors="replace").split("\n")
    if size > max_bytes:
        lines = lines[1:]
    entries: list[list] = []
    for line in lines:
        found = _HEAD.match(line)
        if found:
            entries.append([found.group(1), found.group(2), []])
        elif entries:
            entries[-1][2].append(line)
    return [(at, who, "\n".join(body).strip("\n")) for at, who, body in entries[-count:]] if count > 0 else []
