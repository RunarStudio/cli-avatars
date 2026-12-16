"""CHAT-CARD.5: a board card's room folder, for a card that is not a vault note. No Tk.

The same layout as a vault task room (``TASK.md``, ``chat.md``, ``tools.md``, ``resources/``), kept in the app data
dir as ``card_rooms/<project>/tasks/card-<id8>/``, so the project index finds it like a vault room. It is made when
the card's first file is attached (``ensure``), never on load: a board that attached nothing has no folder and loads
as before. ``TASK.md`` is written from the card (title, status, checklist, description), redacted, and rewritten
when the card changed; ``tools.md`` and ``chat.md`` are starters written once. The chat itself stays in the card's
channel (``ChatStore``). No symlink is ever followed.
"""

from __future__ import annotations

import os
import re
from pathlib import Path

from redaction import redact

ROOT = "card_rooms"
TASK, CHAT, TOOLS, RESOURCES = "TASK.md", "chat.md", "tools.md", "resources"


def project_root(directory: Path | str, project: str) -> Path:
    return Path(directory) / ROOT / (re.sub(r"[^A-Za-z0-9_-]", "-", str(project))[:60] or "board")


def name(card: dict) -> str:
    return f"card-{card['id'][:8]}"


def folder(directory: Path | str, card: dict) -> Path:
    return project_root(directory, card["project"]) / "tasks" / name(card)


def task_md(card: dict) -> str:
    """The brief a new agent reads, from the card."""
    note = f" · {card['status_note']}" if card.get("status_note") else ""
    lines = [f"# {card['title']}", "", f"- status: {card['column']}{note}"]
    lines += [f"- [{'x' if item['done'] else ' '}] {item['text']}" for item in card.get("checklist") or []]
    lines += ["", "Made from the board card when its first file was attached; edit the task on the board.", "",
              str(card.get("body") or "")]
    return redact("\n".join(lines).rstrip() + "\n")


def ensure(directory: Path | str, card: dict) -> Path:
    """Make what is missing of the card's room folder and write ``TASK.md`` from the card; the folder."""
    from vault.room_folder import TOOLS_MD

    room = folder(directory, card)
    base = Path(directory)
    for step in (room / RESOURCES, *(room / RESOURCES).parents):
        if step == base:
            break
        if step.is_symlink():
            raise OSError("card room folder is a symlink")
    (room / RESOURCES).mkdir(parents=True, exist_ok=True)
    text = task_md(card)
    path = room / TASK
    if path.is_symlink():
        raise OSError("TASK.md is a symlink")
    if not path.is_file() or path.read_text(encoding="utf-8", errors="replace") != text:
        tmp = room / (TASK + ".tmp")
        tmp.write_text(text, encoding="utf-8", newline="\n")
        os.replace(tmp, path)
    for file, start in ((TOOLS, TOOLS_MD), (CHAT, f"# {room.name}\n\n")):
        try:
            with open(room / file, "x", encoding="utf-8", newline="\n") as handle:
                handle.write(start)
        except FileExistsError:
            continue
    return room
