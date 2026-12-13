"""UI-FORGE part B: Archive completed and Reopen for the Kanban window, and a task room's card. No Tk.

Archiving adds the ``archived`` label (the card's own Archive); nothing is moved or deleted, so Reopen undoes it.
The vault's 7-day archive ritual is separate and unchanged.
"""

from __future__ import annotations

from pathlib import Path

from events import EventRejected
from registry.facade import Registry
from registry.policy import ARCHIVED_LABEL
from cli_avatars.app.tasks_view import OpenTask

ARCHIVED_SHOWN = 12
TASK_ROOM = "task:"


def _cards(registry: Registry) -> list[dict]:
    root = registry.store.root
    projects = sorted(p.name for p in root.iterdir() if p.is_dir()) if root.is_dir() else []
    found = []
    for name in projects:
        try:
            found.extend(registry.task_list(name, archived=True))
        except EventRejected:
            continue
    return found


def archive_done(directory: Path | str) -> list[str]:
    """Archive every done card on every board; the ids archived, for Undo."""
    registry = Registry(directory)
    out = []
    for card in _cards(registry):
        if card["column"] == "done" and ARCHIVED_LABEL not in card["labels"]:
            try:
                registry.task_archive(card["id"])
            except EventRejected:
                continue
            out.append(card["id"])
    return out


def reopen(directory: Path | str, ids) -> list[str]:
    """Take ``ids`` off the archive; the ids reopened."""
    registry = Registry(directory)
    out = []
    for card_id in ids:
        try:
            registry.task_reopen(card_id)
        except EventRejected:
            continue
        out.append(card_id)
    return out


def archived(directory: Path | str, limit: int = ARCHIVED_SHOWN) -> list[OpenTask]:
    """The archived cards, newest first, to reopen."""
    cards = [c for c in _cards(Registry(directory)) if ARCHIVED_LABEL in c["labels"]]
    cards.sort(key=lambda c: c["updated"], reverse=True)
    return [OpenTask(c["id"], c["title"], c["column"]) for c in cards[:limit]]


def room_card(directory: Path | str, topic: str) -> str | None:
    """The card id of a vault task room (topic ``task:<slug>``); None for any other room."""
    store = Registry(directory).store
    if not topic.startswith(TASK_ROOM) or not hasattr(store, "note_card"):
        return None
    card = store.note_card(topic[len(TASK_ROOM):])
    return card["id"] if card else None
