"""T2767: what the AI woken on a task is doing, for the detail panel's foot, read from the vault. No Tk.

``read`` returns ``None`` while no AI holds, is linked to or wrote on the task. Else a ``Live``: who (Claude, Cursor,
Grok), its state (``WORKING``: holds the task; ``ASKING``: wrote last and the turn is yours, a question or a hand-over
summary; ``DONE``: closed; ``LINKED``: woken, nothing yet), the last activity time, its last words from the exchange
and their head (``kind``: Pregunta, Handover, Archivada), the room's files changed since the Wake's handover. Fed by
the MCP verbs or the handover's exchange.md fallback.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

from cli_avatars.app import mvp_tasks, wake_wire
from vault import exchange, room_read, store, task_links

WORKING, ASKING, DONE, LINKED = "working", "asking", "done", "linked"
HEADS = ("Pregunta · ", "Handover · ", "Archivada · ")
SKIP = {exchange.NAME, wake_wire.HANDOVER}
CHANGED_MAX = 5


@dataclass
class Live:
    who: str
    state: str
    at: float | None = None
    text: str = ""
    changed: list = field(default_factory=list)
    kind: str = ""


def read(root: Path | str, rel: str, room: Path | str, now: float) -> Live | None:
    task = room_read.room(root, rel, chat=0)
    if task is None:
        return None
    links = sorted((r for r in task_links.load(root) if r["rel"] == rel), key=lambda r: -r["at"])
    rows = exchange.entries(room, 20)
    said = next((r for r in reversed(rows) if r["kind"] == "novedades"), None)
    last_is_ai = bool(rows) and rows[-1]["kind"] == "novedades"
    cli = task.taken_by.partition(":")[0] or (links[0]["cli"] if links else "") or _cli_of(said)
    if not cli and said is None:
        return None
    bucket = mvp_tasks.bucket(task)
    if bucket == mvp_tasks.CLOSED:
        state = DONE
    elif bucket == "te_toca" and last_is_ai:
        state = ASKING
    elif task.taken_by:
        state = WORKING
    elif links or said is not None:
        state = LINKED
    else:
        return None
    changed, newest = _changed(Path(room))
    times = [links[0]["at"]] if links else []
    if last_is_ai:
        times.append(_mtime(exchange.path(room)))
    at = max((t for t in times + [newest] if t), default=None)
    kind = said["text"].partition(" · ")[0] if said and said["text"].startswith(HEADS) else ""
    return Live(wake_wire.NAMES.get(cli, cli.capitalize() or "IA"), state, at, _words(said), changed, kind)


def _words(row: dict | None) -> str:
    """An entry's text without its ``Pregunta · claude:1a2b`` head line."""
    if row is None:
        return ""
    head, _sep, rest = row["text"].partition("\n")
    return rest.strip() if head.startswith(HEADS) else row["text"].strip()


def _cli_of(row: dict | None) -> str:
    head = row["text"].partition("\n")[0] if row else ""
    for cli in wake_wire.NAMES:
        if head.startswith(HEADS) and f" · {cli}:" in head:
            return cli
    return ""


def _changed(room: Path) -> tuple[list[str], float | None]:
    """Files in the room newer than its handover (the last Wake), newest first, at most ``CHANGED_MAX``."""
    since = _mtime(room / wake_wire.HANDOVER)
    if since is None:
        return [], None
    found = []
    try:
        for path in room.rglob("*"):
            rel = path.relative_to(room)
            if path.is_file() and rel.as_posix() not in SKIP and not any(p.startswith(".") for p in rel.parts):
                when = _mtime(path)
                if when is not None and when > since:
                    found.append((when, rel.as_posix()))
    except OSError:
        return [], None
    found.sort(reverse=True)
    return [name for _when, name in found[:CHANGED_MAX]], (found[0][0] if found else None)


def _mtime(path: Path) -> float | None:
    mark = store.mark(path)
    return mark[0] / 1e9 if mark else None


def ago(at: float | None, now: float) -> str:
    """«ahora», «hace 3 min», «hace 2 h»."""
    if at is None:
        return ""
    minutes = max(0, int(now - at) // 60)
    if minutes < 1:
        return "ahora"
    return f"hace {minutes} min" if minutes < 120 else f"hace {minutes // 60} h"
