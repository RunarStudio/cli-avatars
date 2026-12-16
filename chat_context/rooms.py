"""CHAT-INDEX.1: an app room as a retriever ``Task`` over its project's index, behind ``chat.index`` (off by default).

A vault task room ``task:<slug>`` and a board card's task chat (whose card is a vault note when the vault is on)
have a room folder; a card without one still gets its header, digest, notes, decisions and comments. Any other
room, or the flag off, gives ``None`` and the caller does what it did before. The cache is
``<data dir>/chat_index/<project>-<hash>.sqlite3``. Nothing here starts a process or writes in the vault.
CHAT-COMPOSER.3: ``build`` with a session is what a send carries, only the delta not yet sent in it; ``mark`` writes
it to the sidecar ``<project>-<hash>.chat.ctx.jsonl`` beside the cache (ids and hashes, never text) once sent.
CHAT-ATTACH.4: ``folder`` is a task room's folder for attachments (made on demand), ``add`` indexes one new file of it
at once, ``stats`` counts the project's index; ``build``'s ``pinned`` (paths relative to the room) ride first.
CHAT-CARD.5: a board card that is not a vault note has its room folder in the app data dir (``card_room``), made
with its first attachment only; the card's old pack pins enter the index as pinned notes on every build.
CHAT-DIGEST.6: ``digest`` keeps a finished turn's ``TASK digest:`` line as the room's latest digest (``@<room>/digest``
in the index), which ``build`` then always carries in place of the card's summary. ``mark``'s ``session`` wins over the
one ``build`` keyed, so a CLI that reports an id of its own still finds its sent set on the next turn.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import replace
from pathlib import Path

from chat_context import card_room
from chat_context import digest as digest_line
from chat_context import pinned as pinned_notes
from chat_context.index import Index
from chat_context.retriever import BUDGET, ContextRetriever, Session, Task, mark_sent

CACHE = "chat_index"
DIGEST = "digest"
BUDGET_RANGE = (1000, 50000)


def enabled(config: object) -> bool:
    chat = config.get("chat") if isinstance(config, dict) else None
    return isinstance(chat, dict) and chat.get("index") is True


def budget(config: object) -> int:
    chat = config.get("chat") if isinstance(config, dict) else None
    raw = chat.get("index_budget") if isinstance(chat, dict) else None
    ok = isinstance(raw, int) and not isinstance(raw, bool) and BUDGET_RANGE[0] <= raw <= BUDGET_RANGE[1]
    return raw if ok else BUDGET


def preview(directory: Path | str, config: object, room: str, prompt: str) -> dict | None:
    """What a message ``prompt`` in ``room`` would carry, or ``None`` (flag off, or not a task room)."""
    return build(directory, config, room, prompt, None)


def mark(found: dict | None, session: str | None = None) -> None:
    """After the CLI started: the pieces ``found`` carried join its session's sent set (``session``: the key the CLI
    reported, known only once it answered; else the one ``build`` used)."""
    if found is None:
        return
    sent = Session(found["sidecar"], f"{found['room']}|{session}") if session else found.get("session")
    if sent is not None:
        mark_sent(sent, found["items"])


def build(directory: Path | str, config: object, room: str, prompt: str, session: str | None,
          pinned=()) -> dict | None:
    """``preview``; with a ``session`` key, only what that session has not been sent yet, and ``found["session"]``
    for ``mark``."""
    if not enabled(config) or not isinstance(room, str) or not room:
        return None
    found = _vault_room(config, room) or _card_room(directory, room)
    if found is None:
        return None
    name, root, task, docs = found
    key = _key(name, root)
    index = Index(Path(directory) / CACHE / f"{key}.sqlite3", root)
    sidecar = Path(directory) / CACHE / f"{key}.chat.ctx.jsonl"
    sent = Session(sidecar, f"{room}|{session}") if session else None
    try:
        for doc_name, kind, text in docs:
            index.put(task.room, doc_name, kind, text)
        if task.card:
            pinned_notes.sync(index, task.room, directory, task.card)
        latest = " ".join(hit["text"] for hit in index.chunks_of(f"@{task.room}/{DIGEST}"))
        task = replace(task, digest=latest) if latest else task
        found = ContextRetriever(index, budget(config)).build(task, prompt, sent,
                                                                  [f"tasks/{task.room}/{p}" for p in pinned])
        return {**found, "session": sent, "sidecar": sidecar, "room": room}
    finally:
        index.close()


def digest(directory: Path | str, config: object, room: str, texts: list[str], outcome: str = "ok") -> str:
    """A finished turn's last ``TASK digest:`` line (cleaned, capped) as the room's latest digest; ``""`` when the
    flag is off, the turn did not end ``ok``, there is no such line or the room is not a task chat."""
    line = digest_line.parse(texts) if outcome == "ok" and enabled(config) and isinstance(room, str) else ""
    found = (_vault_room(config, room) or _card_room(directory, room)) if line else None
    if found is None:
        return ""
    index = Index(Path(directory) / CACHE / f"{_key(found[0], found[1])}.sqlite3", found[1])
    try:
        index.put(found[2].room, DIGEST, "digest", line)
    finally:
        index.close()
    return line


def folder(directory: Path | str, config: object, room: str, make: bool = True) -> tuple[Path, Path] | None:
    """A task room's ``(project folder, room folder)``, the room folder made if missing (``make``); ``None`` when the
    room has none (not a task chat). A board card's folder is in the app data dir (``card_room``)."""
    places = _places(directory, config, room, make)
    return places[1:] if places is not None else None


def _places(directory: Path | str, config: object, room: str, make: bool = True) -> tuple[str, Path, Path] | None:
    from vault import room_folder

    found = (_vault_room(config, room) or _card_room(directory, room)) if isinstance(room, str) and room else None
    if found is None or found[1] is None:
        return None
    name, root, task = found[0], found[1], found[2]
    note = root / "tasks" / f"{task.room}.md"
    if note.is_file() and not note.is_symlink():
        return name, root, room_folder.ensure(note) if make else room_folder.folder(note)
    card = _card(directory, room)
    if card is None or root != card_room.project_root(directory, card["project"]):
        return None
    return name, root, card_room.ensure(directory, card) if make else card_room.folder(directory, card)


def add(directory: Path | str, config: object, room: str, rel: str) -> int:
    """Index the room's new file ``rel`` (relative to the room) now; chunks added (0 with the flag off)."""
    places = _places(directory, config, room) if enabled(config) else None
    if places is None:
        return 0
    name, root, here = places
    index = Index(Path(directory) / CACHE / f"{_key(name, root)}.sqlite3", root)
    try:
        return index.add(f"{here.relative_to(root).as_posix()}/{rel}")
    finally:
        index.close()


def stats(directory: Path | str, config: object, room: str) -> dict | None:
    """The project index's ``docs`` and ``chunks`` (after a sync), or ``None`` with the flag off or no folder. Makes
    no folder."""
    places = _places(directory, config, room, make=False) if enabled(config) else None
    if places is None:
        return None
    index = Index(Path(directory) / CACHE / f"{_key(*places[:2])}.sqlite3", places[1])
    try:
        index.sync()
        return index.stats()
    finally:
        index.close()


def card_head(directory: Path | str, config: object, room: str) -> dict | None:
    """CHAT-CARD.5: what the dark task card's header shows (``title``, ``state``, ``project``, ``topic``,
    ``summary``), or ``None`` when ``room`` is not a task chat. Reads only; any flag."""
    if not isinstance(room, str) or not room:
        return None
    card = _card(directory, room)
    if card is not None:
        summary = " | ".join(line.strip() for line in str(card.get("summary") or "").splitlines() if line.strip())
        return {"title": card["title"], "state": card["column"], "project": card["project"],
                "topic": _topic_title(directory, card.get("topic") or ""), "summary": summary}
    found = _vault_room(config, room)
    if found is None:
        return None
    status = re.search(r"(?m)^- status: (.+)$", found[2].header)
    return {"title": found[2].title, "state": status.group(1).strip() if status else "open", "project": found[0],
            "topic": "", "summary": found[2].digest}


def _topic_title(directory: Path | str, topic: str) -> str:
    from events import EventRejected
    from topics import get_topic

    try:
        entry = get_topic(directory, topic, timeout=0.2) if topic else None
    except (EventRejected, OSError):
        entry = None
    return str((entry or {}).get("title") or topic)


def _key(name: str, root: Path | None) -> str:
    return re.sub(r"[^A-Za-z0-9_-]", "-", name)[:40] + "-" + hashlib.sha1(
        str(root.resolve() if root is not None else name).encode("utf-8")).hexdigest()[:10]


def _vault_room(config: object, room: str):
    from vault import layout, room_folder, store

    root = layout.root_from(config)
    if root is None or not room.startswith("task:"):
        return None
    note = room_folder.find(root, room[len("task:"):])
    if note is None:
        return None
    try:
        meta = store.read(note)[0].meta
        text = room_folder.task_md(note)
    except (OSError, ValueError):
        return None
    header = text.split("\nMade from ", 1)[0].strip()
    task = Task(room=room_folder.folder(note).name, title=str(meta.get("title") or note.stem), header=header,
                digest=str(meta.get("summary") or ""))
    return note.parent.parent.name, note.parent.parent, task, []


def _card(directory: Path | str, room: str) -> dict | None:
    from events import EventRejected
    from registry import task_chats

    try:
        return task_chats.task_for(directory, room)
    except (EventRejected, OSError):
        return None


def _card_room(directory: Path | str, room: str):
    from registry.facade import Registry

    card = _card(directory, room)
    if card is None:
        return None
    registry = Registry(directory)
    registry.task_get(card["id"])  # a vault store learns the card's note path on read
    note = getattr(registry.store, "_paths", {}).get(card["id"])
    root = Path(note).parent.parent if note is not None else card_room.project_root(directory, card["project"])
    lines = [f"# {card['title']}", f"- status: {card['column']}" + (f" · {card['status_note']}"
                                                                    if card.get("status_note") else "")]
    lines += [f"- [{'x' if item['done'] else ' '}] {item['text']}" for item in card.get("checklist") or []]
    task = Task(room=Path(note).stem if note is not None else card_room.name(card), title=card["title"],
                card=card["id"], label="task card", header="\n".join(lines), digest=" | ".join(line.strip() for line in str(card.get("summary") or "").splitlines() if line.strip()))
    docs = [("notes", "note", "\n\n".join(n["text"] for n in card.get("notes") or [])),
            ("decisions", "decision", "\n\n".join(_decisions(directory, card["id"]))),
            ("comments", "comment", "\n\n".join(e["text"] for e in card.get("history") or []
                                                if e.get("kind") == "commented" and e.get("text"))),
            ("body", "task", card.get("body") or "")]
    return card["project"], root, task, docs


def _decisions(directory: Path | str, card_id: str) -> list[str]:
    from events import EventRejected
    from registry.task_decisions import for_card, said

    try:
        rows = for_card(directory, card_id)
    except (EventRejected, OSError):
        return []
    return [f"{row['question']} -> {said(row) or 'open'}" for row in rows]
