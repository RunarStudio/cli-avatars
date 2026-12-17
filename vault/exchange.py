"""MVP.4: a task's async exchange log, ``<room>/exchange.md``: dated «puntos» and «novedades» entries. No Tk.

No live session: you add points from the panel, an AI adds news after a Wake, both as ``### <date> · <kind>`` entries.
An attachment is copied into the room's ``resources/`` (``chat_context.attach``: plain names only, allowed types, the
size cap) and the entry holds its relative pointer. The file sits in the room folder, so the reader never lists it.
"""

from __future__ import annotations

import re
import time
from pathlib import Path

from chat_context import attach as attach_mod
from vault import store

NAME = "exchange.md"
KINDS = ("puntos", "novedades")
HEAD = "# Intercambio\n\n"
TAIL_BYTES = 64 * 1024
_ENTRY = re.compile(r"^### (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) · (\S{1,40})\s*$")


def path(room: Path | str) -> Path:
    return Path(room) / NAME


def add(room: Path | str, kind: str, text: str, when: float | None = None) -> None:
    """Append one entry; a write that lost a race is retried on the new file."""
    if kind not in KINDS:
        raise ValueError("kind")
    text = text.strip()
    if not text:
        return
    stamp = time.strftime("%Y-%m-%d %H:%M", time.localtime(time.time() if when is None else when))
    lines = "\n".join(r"\#" + row[1:] if row.startswith("#") else row for row in text.splitlines())
    entry = f"### {stamp} · {kind}\n\n{lines}\n\n"
    target = path(room)
    for _ in range(3):
        try:
            old = target.read_bytes()
            was = store.stamp_of(old)
            base = old.decode("utf-8")
        except FileNotFoundError:
            was, base = None, HEAD
        if base and not base.endswith("\n\n"):
            base = base.rstrip("\n") + "\n\n"
        try:
            store.write(target, base + entry, was)
            return
        except store.Changed:
            continue
    raise store.Changed(target.name)


def attach(room: Path | str, source: Path | str, kind: str = "puntos", limit: int = attach_mod.DEFAULT_MB << 20,
           when: float | None = None) -> attach_mod.Attached:
    """Copy ``source`` into ``<room>/resources/`` and log its pointer. ``attach_mod.Rejected`` names the reason."""
    room = Path(room)
    room.mkdir(parents=True, exist_ok=True)
    found = attach_mod.attach(source, room, limit=limit)
    add(room, kind, attach_mod.note(found), when)
    return found


def entries(room: Path | str, count: int = 10) -> list[dict]:
    """The last ``count`` entries, oldest first: ``at``, ``kind``, ``text``. Reads at most the file's last 64 KB."""
    try:
        with path(room).open("rb") as handle:
            handle.seek(0, 2)
            size = handle.tell()
            handle.seek(max(0, size - TAIL_BYTES))
            raw = handle.read().decode("utf-8", "replace")
    except OSError:
        return []
    out: list[dict] = []
    for line in raw.splitlines():
        hit = _ENTRY.match(line)
        if hit:
            out.append({"at": hit.group(1), "kind": hit.group(2), "lines": []})
        elif out:
            out[-1]["lines"].append(line[1:] if line.startswith(r"\#") else line)
    return [{"at": e["at"], "kind": e["kind"], "text": "\n".join(e["lines"]).strip()} for e in out[-count:]]
