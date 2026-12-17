"""LITE.1: read room folders and task notes for the lite panel, read-only. No Tk.

A room is any folder under a PARA bucket holding a ``TASK.md`` (see ``room_folder``). A task note is
``<bucket>/<project>/tasks/<task>.md`` (not ``*.chat.md``). A project note is a markdown file sitting directly in
Projects or Areas (not ``CONTEXT.md``, ``AGENTS.md``, ``README.md``, or anything under ``_templates/``).

Buckets are the standard ``1-Projects`` … ``4-Archive`` folders and Obsidian-style names (``10 - Projects``,
``zz_archive``, …). A vault that contains ``cli-avatars-dungeon/`` is read there too; pointing at the dungeon
itself reads it once. ``TASK.md`` is the spec's frontmatter (id, title, status, para, owner_bot, updated,
needs_input) or dev's generated brief (``# title`` then ``- key: value`` lines). Task notes use the same
frontmatter (``title``, ``status``, ``waiting``, ``next``, ``turn``, ``taken_by``, …) and fall back to the first
heading, then the file name. Open questions are ``- [ ] Q: …`` lines under ``## Open questions``; an answered one
is ``- [x] Q: … → A: …``. A bad or partial file gives a room with ``error``. Reading never renames or edits a file.
"""

from __future__ import annotations

import os
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path

from vault import chatlog, layout, notes, para
from vault.room_folder import CHAT, RESOURCES, TASK
from vault.room_folder import chat as room_chat

MAX_TASK = 256 * 1024
MAX_ROOMS = 500
DEPTH = 4
_SKIP = {RESOURCES, ".git", ".obsidian", ".trash", layout.APP, "__pycache__", "node_modules"}
_QUESTION = re.compile(r"^\s*[-*] \[([ xX])\] Q:\s*(.*?)(?:\s*(?:→|->)\s*A:\s*(.*))?\s*$")
_DEV_KEY = re.compile(r"^- ([a-z][a-z_-]{0,30}): (.*)$")
_YES = {"true", "yes", "1"}


@dataclass
class Room:
    rel: str
    para: str
    id: str = ""
    title: str = ""
    status: str = ""
    owner_bot: str = ""
    updated: str = ""
    needs_input: bool = False
    waiting: str = ""
    next: str = ""
    turn: str = ""
    taken_by: str = ""
    questions: list = field(default_factory=list)
    error: str | None = None
    body: str = ""
    chat: list = field(default_factory=list)
    resources: list = field(default_factory=list)

    @property
    def needs_you(self) -> bool:
        return self.needs_input or any(not q["done"] for q in self.questions)

    def summary(self) -> dict:
        """The list row: no body, chat or resources."""
        row = {k: v for k, v in asdict(self).items() if k not in ("body", "chat", "resources")}
        return {**row, "needs_you": self.needs_you}

    def detail(self) -> dict:
        return {**asdict(self), "needs_you": self.needs_you}


def rooms(root: Path | str, limit: int = MAX_ROOMS) -> list[Room]:
    """Every room and task note of the vault, sorted by path, at most ``limit``; never raises for a file."""
    root = Path(root)
    return [_load_any(root, path) for path in _entries(root)[:limit]]


def room(root: Path | str, rel: str, chat: int = 20) -> Room | None:
    """One room with body, last ``chat`` messages and resource names; ``None`` unless ``rel`` is a listed entry."""
    root = Path(root)
    if not rel or rel.startswith(("/", "\\")) or "\\" in rel or ".." in rel.split("/"):
        return None
    path = {_rel(root, item): item for item in _entries(root)}.get(rel)
    if path is None:
        return None
    found = _load_any(root, path, body=True)
    _attach(found, path, chat)
    return found


def _entries(root: Path) -> list[Path]:
    """Room folders (``TASK.md``) and task or project notes. Each path once, sorted by vault-relative name."""
    found: list[Path] = []
    seen: set[str] = set()

    def add(path: Path) -> None:
        rel = _rel(root, path)
        if rel not in seen:
            seen.add(rel)
            found.append(path)

    for canon, top in para.para_dirs(root):
        if top.is_symlink() or not top.is_dir():
            continue
        flat = canon in (layout.PROJECTS, layout.AREAS)
        for here, dirs, files in os.walk(top, followlinks=False):
            here_path = Path(here)
            try:
                depth = len(here_path.relative_to(top).parts)
            except ValueError:
                dirs[:] = []
                continue
            dirs[:] = sorted(d for d in dirs if d not in _SKIP and d != "_templates" and not d.startswith(".")
                             and depth < DEPTH and not os.path.islink(os.path.join(here, d)))
            if depth and TASK in files and _plain_file(here_path / TASK):
                add(here_path)
            if here_path.name == "tasks" or (depth == 0 and flat):
                for name in files:
                    path = here_path / name
                    if para.is_note(path):
                        add(path)
    found.sort(key=lambda path: _rel(root, path))
    return found


def _plain_file(path: Path) -> bool:
    return path.is_file() and not path.is_symlink()


def _rel(root: Path, folder: Path) -> str:
    return folder.relative_to(root).as_posix()


def _para_folder(root: Path, path: Path) -> str:
    parts = path.relative_to(root).parts
    if parts and parts[0] == para.DUNGEON and len(parts) > 1:
        return parts[1]
    return parts[0] if parts else ""


def _load_any(root: Path, path: Path, body: bool = False) -> Room:
    if path.is_file():
        return _load_file(root, path, body)
    return _load(root, path, body)


def _load(root: Path, folder: Path, body: bool = False) -> Room:
    rel = _rel(root, folder)
    found = Room(rel=rel, para=_para_folder(root, folder), id=folder.name, title=folder.name)
    text, reason = _read(folder / TASK)
    if reason or text is None:
        found.error = f"TASK.md {reason or 'cannot be read'}"
        return found
    meta, rest, bad = _split(text)
    if bad:
        found.error = f"TASK.md {bad}"
        return found
    _fill(found, meta, rest, body)
    return found


def _load_file(root: Path, path: Path, body: bool = False) -> Room:
    rel = _rel(root, path)
    found = Room(rel=rel, para=_para_folder(root, path), id=path.stem, title=path.stem)
    text, reason = _read(path)
    if reason or text is None:
        found.error = f"note {reason or 'cannot be read'}"
        return found
    meta, rest, bad = _split(text)
    if bad:
        found.error = f"note {bad}"
        return found
    _fill(found, meta, rest, body)
    found.title = para.note_title(path, meta, rest)
    if not found.id:
        found.id = path.stem
    return found


def _read(path: Path) -> tuple[str | None, str | None]:
    """``(text, reason)``. ``reason`` is a short tail for ``TASK.md …`` / ``note …``."""
    try:
        data = path.read_bytes()
    except OSError:
        return None, "cannot be read"
    if len(data) > MAX_TASK:
        return None, "is too big"
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        return None, "cannot be read"
    if "\x00" in text:
        return None, "is not text"
    return text, None


def _split(text: str) -> tuple[dict, str, str | None]:
    """``(meta, body, error)``. An unclosed ``---`` block is an error and the text is left unread as meta."""
    if text.startswith("---"):
        note = notes.load(text)
        if not note.meta and note.body == text:
            return {}, text, "frontmatter is not closed"
        return note.meta, note.body, None
    meta, rest = _dev_meta(text)
    return meta, rest, None


def _fill(found: Room, meta: dict, rest: str, body: bool) -> None:
    for key in ("id", "title", "status", "owner_bot", "updated", "waiting", "next", "turn", "taken_by"):
        value = meta.get(key)
        if value not in (None, "") and not isinstance(value, (list, dict)):
            setattr(found, key, " ".join(str(value).split())[:200])
    if not found.owner_bot and found.taken_by:
        found.owner_bot = found.taken_by
    found.needs_input = meta.get("needs_input") is True or str(meta.get("needs_input", "")).lower() in _YES
    found.questions = _questions(rest)
    if body:
        found.body = rest.strip()


def _attach(found: Room, path: Path, chat: int) -> None:
    if path.is_file():
        chat_path = room_chat(path)
        resource_dir = path.with_suffix("") / RESOURCES
    else:
        chat_path = path / CHAT
        resource_dir = path / RESOURCES
    found.chat = [{"at": at, "who": who, "text": _unescape(text)}
                  for at, who, text in chatlog.tail(chat_path, chat)] if _plain_file(chat_path) else []
    try:
        found.resources = sorted(p.name for p in resource_dir.iterdir()
                                 if not p.is_symlink() and not p.name.startswith("."))[:100]
    except OSError:
        found.resources = []


def _dev_meta(text: str) -> tuple[dict, str]:
    """Dev's generated TASK.md: ``# title``, a blank line, ``- key: value`` lines; the rest is the body."""
    lines, meta = text.splitlines(), {}
    if lines and lines[0].startswith("# "):
        meta["title"] = lines[0][2:].strip()
    for line in lines[1:]:
        found = _DEV_KEY.match(line)
        if found:
            meta.setdefault(found.group(1), found.group(2).strip())
        elif line.strip():
            break
    return meta, text


def _questions(text: str) -> list[dict]:
    out, inside = [], False
    for line in text.splitlines():
        if line.startswith("#"):
            inside = line.lstrip("#").strip().lower() == "open questions"
            continue
        found = _QUESTION.match(line) if inside else None
        if found:
            out.append({"q": found.group(2)[:500], "a": (found.group(3) or "")[:500], "done": found.group(1) != " "})
    return out[:50]


def _unescape(text: str) -> str:
    return "\n".join(line[1:] if line.startswith("\\#") else line for line in text.split("\n"))
