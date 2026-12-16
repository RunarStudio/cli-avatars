"""LITE.1: read room folders for the lite panel, read-only. No Tk.

A room is any folder under ``1-Projects/ 2-Areas/ 3-Resources/ 4-Archive/`` holding a ``TASK.md`` (see
``room_folder``). ``TASK.md`` is the spec's frontmatter (id, title, status, para, owner_bot, updated, needs_input)
or dev's generated brief (``# title`` then ``- key: value`` lines). Open questions are ``- [ ] Q: …`` lines under
``## Open questions``; an answered one is ``- [x] Q: … → A: …``. A bad or partial file gives a room with ``error``.
"""

from __future__ import annotations

import os
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path

from vault import chatlog, layout, notes
from vault.room_folder import CHAT, RESOURCES, TASK

PARA = (layout.PROJECTS, layout.AREAS, layout.RESOURCES, layout.ARCHIVE)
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
    """Every room of the vault, sorted by path, at most ``limit``; never raises for a file."""
    root = Path(root)
    return [_load(root, folder) for folder in _folders(root)[:limit]]


def room(root: Path | str, rel: str, chat: int = 20) -> Room | None:
    """One room with body, last ``chat`` messages and resource names; ``None`` unless ``rel`` is a listed room."""
    root = Path(root)
    if rel not in {_rel(root, folder) for folder in _folders(root)}:
        return None
    folder = root.joinpath(*rel.split("/"))
    found = _load(root, folder, body=True)
    found.chat = [{"at": at, "who": who, "text": _unescape(text)}
                  for at, who, text in chatlog.tail(folder / CHAT, chat)] if _plain_file(folder / CHAT) else []
    try:
        found.resources = sorted(p.name for p in (folder / RESOURCES).iterdir()
                                 if not p.is_symlink() and not p.name.startswith("."))[:100]
    except OSError:
        found.resources = []
    return found


def _folders(root: Path) -> list[Path]:
    found = []
    for part in PARA:
        top = root / part
        if top.is_symlink() or not top.is_dir():
            continue
        for here, dirs, files in os.walk(top):
            depth = len(Path(here).relative_to(top).parts)
            dirs[:] = sorted(d for d in dirs if d not in _SKIP and not d.startswith(".") and depth < DEPTH
                             and not os.path.islink(os.path.join(here, d)))
            if depth and TASK in files and _plain_file(Path(here) / TASK):
                found.append(Path(here))
    return sorted(found, key=lambda p: _rel(root, p))


def _plain_file(path: Path) -> bool:
    return path.is_file() and not path.is_symlink()


def _rel(root: Path, folder: Path) -> str:
    return folder.relative_to(root).as_posix()


def _load(root: Path, folder: Path, body: bool = False) -> Room:
    rel = _rel(root, folder)
    found = Room(rel=rel, para=rel.split("/")[0], id=folder.name, title=folder.name)
    try:
        data = (folder / TASK).read_bytes()
        text = data.decode("utf-8") if len(data) <= MAX_TASK else None
    except (OSError, UnicodeDecodeError):
        found.error = "TASK.md cannot be read"
        return found
    if text is None:
        found.error = "TASK.md is too big"
        return found
    if "\x00" in text:
        found.error = "TASK.md is not text"
        return found
    if text.startswith("---"):
        note = notes.load(text)
        if not note.meta and note.body == text:
            found.error = "TASK.md frontmatter is not closed"
            return found
        meta, rest = note.meta, note.body
    else:
        meta, rest = _dev_meta(text)
    for key in ("id", "title", "status", "owner_bot", "updated"):
        value = meta.get(key)
        if value not in (None, "") and not isinstance(value, (list, dict)):
            setattr(found, key, " ".join(str(value).split())[:200])
    found.needs_input = meta.get("needs_input") is True or str(meta.get("needs_input", "")).lower() in _YES
    found.questions = _questions(rest)
    if body:
        found.body = rest.strip()
    return found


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
