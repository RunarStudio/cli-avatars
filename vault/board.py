"""VAULT.2: the task board on the vault. One task = one note, ``1-Projects/<project>/tasks/<slug>.md``; its
frontmatter is the card. No Tk.

``VaultStore`` is ``LocalStore`` with the card fields a person reads kept in the note (title, status, tags, body…)
and the rest (history, checklist, chats) plus events and the lock under ``.dungeon/board/``. The note wins: an
Obsidian edit or a sync is read as it is. A write never overwrites a note changed since it was read (``changed``),
keeps unknown keys and leaves fields it did not change byte for byte. Each card event is also appended to the
task's ``<slug>.chat.md``, the thread the Foro shows. Note text is data: it is validated like any card.
"""

from __future__ import annotations

import copy
import time
import uuid
from pathlib import Path

from board.model import COLUMNS, MAX_LABELS, clean_board_project, valid_uuid, validate_card
from board.store import LocalStore
from events import EventRejected
from vault import layout, notes
from vault import store as files

# card key -> note key
FIELDS = {"title": "title", "column": "status", "labels": "tags", "assignee": "assignee", "topic": "topic",
          "progress": "progress", "pr": "pr", "status_note": "note", "learnt": "learnt", "summary": "summary",
          "created": "created", "updated": "updated"}
ID_SPACE = uuid.UUID("5b0c7a52-3d47-4c1e-9a55-2f6f3f1d0a17")
# note path -> ((note mark, sidecar mark), (stamp, note, card)): shared, every caller builds its own store
_SEEN: dict[Path, tuple[tuple, tuple]] = {}


def tags(value: object) -> list[str]:
    """``[a, '#B']`` or ``"a, #b"`` -> valid board labels, lower case, at most 8; the rest dropped."""
    raw = value if isinstance(value, list) else str(value or "").replace(",", " ").split()
    out = []
    for item in raw:
        label = str(item).strip().lstrip("#").lower()
        try:
            validate_card({**_STUB, "labels": [label]})
        except EventRejected:
            continue
        if label not in out:
            out.append(label)
    return out[:MAX_LABELS]


def chat_path(note: Path) -> Path:
    from vault import room_folder

    return room_folder.chat(note)


def event_line(event: dict) -> str:
    """A card event as one line of the task's thread."""
    kind = event["kind"]
    if event.get("text"):
        return str(event["text"])
    if kind in ("moved", "assigned", "progress"):
        return f"{kind} {event.get('from') or '-'} → {event.get('to') or '-'}"
    if kind == "chat":
        return f"chat opened ({event.get('target') or '?'})"
    return kind


class VaultStore(LocalStore):
    """The board in the vault; ``directory`` is the app data folder (topics)."""

    def __init__(self, vault: Path | str, directory: Path | str | None = None) -> None:
        super().__init__(directory)
        self.vault = Path(vault).resolve()
        self.root = self.vault / layout.PROJECTS
        self.data = self.vault / layout.APP / "board"
        self._read: dict[Path, tuple[files.Stamp, notes.Note, dict]] = {}
        self._paths: dict[str, Path] = {}

    def list(self, project: str, column: str | None = None, assignee: str | None = None) -> list[dict]:
        project = clean_board_project(project)
        cards = [c for c in (self._load_note(p, project) for p in self._notes(project)) if c is not None]
        cards = [c for c in cards if (not column or c["column"] == column) and (not assignee or c["assignee"] == assignee)]
        return sorted(cards, key=lambda c: c["updated"], reverse=True)

    def get(self, card_id: str) -> dict | None:
        if not valid_uuid(card_id):
            return None
        known = self._paths.get(card_id)
        if known is not None:
            card = self._load_note(known, known.parent.parent.name)
            if card is not None and card["id"] == card_id:
                return card
        for project in self._projects():
            for path in self._notes(project):
                card = self._load_note(path, project)
                if card is not None and card["id"] == card_id:
                    return card
        return None

    def learnt(self, project: str | None = None) -> list[dict]:
        if project is None:
            from board.model import learnt_row

            rows = [row for name in self._projects() for row in map(learnt_row, self.list(name)) if row]
            return sorted(rows, key=lambda r: (r["done_at"], r["card"]))
        return super().learnt(project)

    def note_card(self, slug: str) -> dict | None:
        """The card of the task note ``<project>/tasks/<slug>.md`` (a task room's topic is ``task:<slug>``)."""
        for project in self._projects():
            path = self.root / project / "tasks" / f"{slug}.md"
            if path in self._notes(project):
                return self._load_note(path, project)
        return None

    def sync(self) -> str:
        return "vault"

    def _projects(self) -> list[str]:
        if not self._safe_dir(self.root):
            return []
        out = []
        for path in sorted(self.root.iterdir()):
            try:
                if self._safe_dir(path) and clean_board_project(path.name) == path.name:
                    out.append(path.name)
            except EventRejected:
                continue
        return out

    def _notes(self, project: str) -> list[Path]:
        folder = self.root / project / "tasks"
        if not self._safe_dir(self.root / project) or not self._safe_dir(folder):
            return []
        return sorted(p for p in folder.glob("*.md") if not p.name.endswith(".chat.md") and not p.is_symlink())

    def _load_note(self, path: Path, project: str) -> dict | None:
        """The card of one note, sidecar fields under the note's; ``None`` for a note that cannot be read."""
        seen = _SEEN.get(path)
        if seen is not None and seen[0] == (files.mark(path), files.mark(self._side(project, seen[1][2]["id"]))):
            stamp, note, card = copy.deepcopy(seen[1])
            self._read[path] = (stamp, note, card)
            self._paths[card["id"]] = path
            return copy.deepcopy(card)
        mark = files.mark(path)
        try:
            note, stamp = files.read(path)
        except (OSError, ValueError):
            return None
        meta = note.meta
        ident = meta.get("id") if valid_uuid(meta.get("id")) else str(uuid.uuid5(ID_SPACE, f"{project}/{path.name}"))
        side = super()._load(self._side(project, ident))
        try:
            mtime = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(path.stat().st_mtime))
        except OSError:
            return None
        card = side or {"id": ident, "project": project, "title": path.stem, "column": "todo", "created": mtime,
                        "updated": mtime}
        card = {**card, "id": ident, "project": project, "body": note.body}
        try:
            card = validate_card({**card, "checklist": card.get("checklist", []), "chats": card.get("chats", [])})
        except EventRejected:
            return None
        for key, name in FIELDS.items():
            if name not in meta:
                continue
            value = meta[name]
            if key == "labels":
                value = tags(value)
            elif key == "column" and value not in COLUMNS:
                continue
            elif value == "" and key not in ("title", "created", "updated"):
                value = None
            try:
                card = validate_card({**card, key: value})
            except EventRejected:
                continue
        if side is not None:
            card = {**card, "checklist": side["checklist"], "chats": side["chats"], "history": side["history"]}
        self._read[path] = (stamp, note, card)
        self._paths[ident] = path
        _SEEN[path] = ((mark, files.mark(self._side(project, ident))), copy.deepcopy((stamp, note, card)))
        return card

    def _side(self, project: str, ident: str) -> Path:
        return self.data / project / "cards" / f"{ident}.json"

    def _write_card(self, card: dict) -> None:
        """The note first (only when it is still the one read), then the sidecar."""
        path = self._paths.get(card["id"])
        _SEEN.pop(path, None)
        stamp, note, old = self._read.get(path, (None, None, None)) if path is not None else (None, None, None)
        if note is None:
            path = None
            note = notes.Note(meta={"type": "task", "id": card["id"]})
        for key, name in FIELDS.items():
            if old is not None and old.get(key) == card[key]:
                continue
            if card[key] is None or card[key] == "":
                note.meta.pop(name, None)
            else:
                note.meta[name] = list(card[key]) if key == "labels" else card[key]
        if old is None or old["body"] != card["body"]:
            note.body = card["body"]
        note.meta.setdefault("id", card["id"])
        try:
            path = self._write_note(card, note, path, stamp)
        except files.Changed:
            raise EventRejected("changed") from None
        except OSError as exc:
            raise EventRejected("io") from exc
        super()._write_card(card)
        self._read.pop(path, None)

    def _write_note(self, card: dict, note: notes.Note, path: Path | None, stamp) -> Path:
        if path is not None:
            files.write(path, note, stamp)
            return path
        folder = self.root / card["project"] / "tasks"
        base = layout.slug(card["title"])
        for n in range(1, 1000):
            path = folder / (f"{base}.md" if n == 1 else f"{base}-{n}.md")
            try:
                files.write(path, note, None)
            except files.Changed:
                continue
            self._paths[card["id"]] = path
            return path
        raise files.Changed(base)

    def _write_with_events(self, card: dict, events: list[dict]) -> None:
        super()._write_with_events(card, events)
        path = self._paths.get(card["id"])
        if path is None:
            return
        from chat_context.store import ChatStore, Entry

        try:
            for event in events:
                ChatStore.md(chat_path(path)).append(Entry(who=event["actor"], role="app", text=event_line(event)))
        except OSError:
            return


_STUB = {"id": "00000000-0000-4000-8000-000000000000", "title": "x", "project": "x", "column": "todo",
         "created": "2031-01-01T00:00:00Z", "updated": "2031-01-01T00:00:00Z"}
