"""DUNGEON-MAP.4: a room's folder, so a clean agent knows the room from it alone. No Tk.

A task room is ``<project>/tasks/<slug>/`` beside its note ``<slug>.md``; a project room is its ``1-Projects/<name>/``
folder, its ``CONTEXT.md`` the note. The folder holds ``TASK.md`` (made from the note: brief, status, criteria; the
note stays the one to edit), ``chat.md`` (the room's thread; the old ``<slug>.chat.md`` moves in), ``resources/`` and
``tools.md`` (the room's tools and rules: a starter once, then the user's). It is made on demand, never on load: a
vault of single notes reads and draws as before.
"""

from __future__ import annotations

import os
import re
from pathlib import Path

from events import sanitize_text
from redaction import redact
from vault import layout, store

TASK, CHAT, RESOURCES, TOOLS = "TASK.md", "chat.md", "resources", "tools.md"
KEYS = ("status", "project", "goal", "next", "due", "done-when", "parent", "tags")
CAP = 4000
_SLUG = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$")
HEAD = ("[room folder: {folder}. You work in this room. Read TASK.md (the brief, status and when it is done) and "
        "tools.md (this room's tools and rules) first; chat.md is the room's thread so far, resources/ its files. "
        "Change the task in its note or with task_update, not in TASK.md.]")
END = "[end room folder]"
TOOLS_MD = """# Tools and rules for this room

Read TASK.md first, then this file. The room's thread is chat.md; files for the task go in resources/.

## Tools

- (the tools, commands or MCP verbs this task uses)

## Rules

- (what to always or never do here)
"""


def folder(note: Path) -> Path:
    """The room folder of a task note, or of a project's ``CONTEXT.md``."""
    note = Path(note)
    return note.parent if note.name == "CONTEXT.md" else note.with_suffix("")


def chat(note: Path) -> Path:
    """The room's thread: ``chat.md`` once the folder exists, else the old ``<slug>.chat.md``."""
    note, room = Path(note), folder(note)
    if (room / TASK).is_file() or note.name == "CONTEXT.md":
        return room / CHAT
    return note.with_name(note.stem + ".chat.md")


def find(root: Path | str, slug: str) -> Path | None:
    """The note of room ``task:<slug>`` (``1-Projects``, then ``2-Areas``); ``None`` when there is none."""
    if not _SLUG.match(slug) or slug.endswith(".chat"):
        return None
    for part in (layout.PROJECTS, layout.AREAS):
        found = sorted(p for p in (Path(root) / part).glob(f"*/tasks/{slug}.md") if p.is_file() and not p.is_symlink())
        if found:
            return found[0]
    return None


def ensure(note: Path) -> Path:
    """Make what is missing of the note's room folder and write ``TASK.md`` from the note; the folder."""
    note = Path(note)
    room = folder(note)
    (room / RESOURCES).mkdir(parents=True, exist_ok=True)
    old = note.with_name(note.stem + ".chat.md")
    if note.name != "CONTEXT.md" and old.is_file() and not (room / CHAT).exists():
        os.replace(old, room / CHAT)
    text = task_md(note)
    if not (room / TASK).is_file() or (room / TASK).read_text(encoding="utf-8", errors="replace") != text:
        store.write(room / TASK, text, store.current(room / TASK))
    for name, start in ((TOOLS, TOOLS_MD), (CHAT, f"# {room.name}\n\n")):
        try:
            with open(room / name, "x", encoding="utf-8", newline="\n") as handle:
                handle.write(start)
        except FileExistsError:
            continue
    return room


def task_md(note: Path) -> str:
    """The brief a new agent reads: title, the note's keys that say status and when it is done, then its body."""
    try:
        made = store.read(note)[0]
    except (OSError, ValueError):
        made = None
    meta, body = (made.meta, made.body) if made is not None else ({}, "")
    title = str(meta.get("title") or (note.parent.name if note.name == "CONTEXT.md" else note.stem))
    keys = [f"- {k}: {', '.join(map(str, v)) if isinstance(v, list) else v}" for k in KEYS if (v := meta.get(k))]
    source = "CONTEXT.md" if note.name == "CONTEXT.md" else f"../{note.name}"
    body = body.strip().removeprefix(f"# {title}").strip()
    lines = [f"# {title}", "", *keys, "", f"Made from `{source}` when a session starts; edit the task there.", "",
             body]
    return "\n".join(lines).rstrip() + "\n"


def block(room: Path, cap: int = CAP) -> str:
    """What a fresh session in the room gets first: where it is, then ``TASK.md`` and ``tools.md``, capped."""
    parts = [HEAD.format(folder=room)]
    for name in (TASK, TOOLS):
        try:
            text = (room / name).read_text(encoding="utf-8", errors="replace")[:cap]
        except OSError:
            continue
        lines = [sanitize_text(line, 400) for line in redact(text).splitlines()]
        parts.append(f"{name}:\n" + "\n".join(lines).strip())
    return "\n\n".join(parts) + f"\n{END}\n"
