"""T2767: a vault task's state changes shared by the MCP task verbs and the detail panel. No Tk.

``set_meta`` edits the note's frontmatter, keeping its body. ``archive`` is the panel's Archivar and the AI's
``task_archive``: ``status: archived`` (the task leaves the lists and the map), no holder, no turn, links dropped, one
exchange line. ``answer`` is your reply from the panel to an AI that asked: a «puntos» entry, and the turn goes back to
the AI that holds or is linked to the task (``task_wait`` returns it there).
"""

from __future__ import annotations

from pathlib import Path

from vault import exchange, notes, store, task_links, task_note


def set_meta(root: Path | str, rel: str, title: str = "", **changes) -> None:
    """Frontmatter keys set (``None`` removes one); the body kept. A note with none gets one, keeping ``title``."""
    path = task_note.note_path(root, rel)
    for _ in range(3):
        text, stamp = task_note.load(path)
        note = notes.load(text)
        if not note.meta and not text.startswith("---") and title:
            note.meta["title"] = title
        for key, value in changes.items():
            if value is None:
                note.meta.pop(key, None)
            else:
                note.meta[key] = value
        try:
            task_note.save(path, notes.dump(note), stamp)
            return
        except store.Changed:
            continue
    raise store.Changed(path.name)


def archive(root: Path | str, rel: str, by: str = "you", title: str = "") -> None:
    """Close the task as archived, whoever held it, and say so in its exchange."""
    set_meta(root, rel, title, status="archived", taken_by=None, turn=None)
    task_links.drop(root, rel)
    exchange.add(task_note.room_dir(task_note.note_path(root, rel)), "novedades", f"Archivada · {by}")


def holder(root: Path | str, rel: str) -> str:
    """The CLI that holds the task (``taken_by``), else the one linked to it last; ``""`` for none."""
    text, _stamp = task_note.load(task_note.note_path(root, rel))
    taken = str(notes.load(text).meta.get("taken_by") or "").partition(":")[0].strip()
    if taken in task_links.CLIS:
        return taken
    rows = sorted((r for r in task_links.load(root) if r["rel"] == rel), key=lambda r: -r["at"])
    return rows[0]["cli"] if rows else ""


def answer(root: Path | str, rel: str, room: Path | str, text: str) -> bool:
    """Your reply as a «puntos» entry; True when an AI holds or is linked to the task and got the turn back."""
    exchange.add(room, "puntos", text)
    cli = holder(root, rel)
    if cli:
        set_meta(root, rel, turn=cli)
    return bool(cli)
