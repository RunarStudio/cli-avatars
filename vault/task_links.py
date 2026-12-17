"""MVP.5: session ↔ task links, kept across a restart in ``<vault>/.dungeon/task_links.json``. No Tk.

Per task (its vault path) and CLI: the session id and when it was last active. The file sits in the app folder the
reader skips, so it never becomes a task. Writes are atomic and retried when another process (the MCP server) wrote
in between; a missing or broken file reads as no links, never an error.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from vault import layout, store

NAME = f"{layout.APP}/task_links.json"
CLIS = ("claude", "cursor", "grok")
SESSION = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_\-]{0,63}$")
MAX_LINKS = 500


def path(root: Path | str) -> Path:
    return Path(root) / NAME


def load(root: Path | str) -> list[dict]:
    """Every valid link: ``rel``, ``cli``, ``session``, ``at`` (epoch seconds)."""
    try:
        data = json.loads(path(root).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    rows = data.get("links") if isinstance(data, dict) else None
    return [_row(r) for r in rows if _valid(r)] if isinstance(rows, list) else []


def get(root: Path | str, rel: str, cli: str) -> dict | None:
    return next((r for r in load(root) if r["rel"] == rel and r["cli"] == cli), None)


def mine(root: Path | str, session: str) -> list[dict]:
    """The links of one session, newest first."""
    return sorted((r for r in load(root) if r["session"] == session), key=lambda r: -r["at"])


def put(root: Path | str, rel: str, cli: str, session: str, at: float) -> None:
    """Link ``session`` to ``rel`` for ``cli`` (one session per task and CLI), active at ``at``."""
    row = {"rel": rel, "cli": cli, "session": session, "at": at}
    if not _valid(row):
        raise ValueError("link")
    row = _row(row)
    update(root, lambda rows: [r for r in rows if (r["rel"], r["cli"]) != (rel, cli)] + [row])


def drop(root: Path | str, rel: str, cli: str | None = None, session: str | None = None) -> None:
    """Forget the links of ``rel``, only ``cli``'s or ``session``'s when given."""
    update(root, lambda rows: [r for r in rows if not (r["rel"] == rel and cli in (None, r["cli"])
                                                       and session in (None, r["session"]))])


def update(root: Path | str, change) -> None:
    """Read, ``change(rows)``, write back atomically; a write that lost a race is retried on the new file."""
    target = path(root)
    for _ in range(5):
        try:
            data = target.read_bytes()
            was = store.stamp_of(data)
        except FileNotFoundError:
            was = None
        rows = sorted(change(load(root)), key=lambda r: -r["at"])[:MAX_LINKS]
        text = json.dumps({"links": rows}, ensure_ascii=False, indent=1) + "\n"
        try:
            store.write(target, text, was)
            return
        except store.Changed:
            continue
    raise store.Changed(target.name)


def stamp(root: Path | str) -> tuple | None:
    """Changes when the file does: one stat."""
    return store.mark(path(root))


def _valid(row: object) -> bool:
    return (isinstance(row, dict) and isinstance(row.get("rel"), str) and 0 < len(row["rel"]) <= 400
            and row.get("cli") in CLIS and isinstance(row.get("session"), str) and bool(SESSION.match(row["session"]))
            and isinstance(row.get("at"), (int, float)) and not isinstance(row.get("at"), bool))


def _row(row: dict) -> dict:
    return {"rel": row["rel"], "cli": row["cli"], "session": row["session"], "at": float(row["at"])}
