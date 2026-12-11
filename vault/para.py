"""SECOND-BRAIN.1 phase 7: the PARA views read from the vault, and Inbox filing. No Tk.

``areas``: each project and area with its goal and next step (``CONTEXT.md`` ``goal``/``next``; no ``next``, the
first open task's ``next`` or title). ``waiting``: open tasks with ``waiting:``. ``habits``: ``- [ ]`` lines under
``## Habits`` in an area's ``CONTEXT.md``. ``inbox``: the ``- `` lines of ``0-Inbox/inbox.md`` and the other notes
in ``0-Inbox``; ``file_item`` moves one to a PARA folder, only when you ask.
"""

from __future__ import annotations

import os
import re
from pathlib import Path, PurePosixPath

from vault import layout, notes, store

INBOX_MD = f"{layout.INBOX}/inbox.md"
TARGETS = (layout.PROJECTS, layout.AREAS, layout.RESOURCES, layout.ARCHIVE)
_HABIT = re.compile(r"^- \[[ xX]\] .+")


def _meta(path: Path) -> dict:
    try:
        return store.head(path).meta
    except OSError:
        return {}


def _text(value: object) -> str:
    return value.strip() if isinstance(value, str) else ""


def tasks(folder: Path) -> list[tuple[Path, dict]]:
    """The task notes of one project or area folder, by file name, with their frontmatter."""
    found = sorted(p for p in (folder / "tasks").glob("*.md") if not p.name.endswith(".chat.md"))
    return [(p, _meta(p)) for p in found]


def areas(root: Path | str) -> list[dict]:
    """Projects then areas: kind, name, goal, next step, open task count."""
    rows = []
    for kind, part in (("project", layout.PROJECTS), ("area", layout.AREAS)):
        base = Path(root) / part
        for folder in sorted(p for p in base.iterdir() if p.is_dir()) if base.is_dir() else []:
            meta = _meta(folder / "CONTEXT.md") if (folder / "CONTEXT.md").is_file() else {}
            open_ = [m for _p, m in tasks(folder) if m.get("status") != "done"]
            step = _text(meta.get("next")) or next((_text(m.get("next")) for m in open_ if _text(m.get("next"))), "")
            step = step or next((_text(m.get("title")) for m in open_ if _text(m.get("title"))), "")
            rows.append({"kind": kind, "name": folder.name, "goal": _text(meta.get("goal")), "next": step,
                         "open": len(open_)})
    return rows


def waiting(root: Path | str) -> list[dict]:
    """Open tasks whose frontmatter has ``waiting:``."""
    rows = []
    for path in sorted(store.tasks(root, limit=10**6)):
        meta = _meta(path)
        if _text(meta.get("waiting")) and meta.get("status") != "done":
            rows.append({"ref": path.relative_to(root).as_posix(), "title": _text(meta.get("title")) or path.stem,
                         "waiting": _text(meta.get("waiting"))})
    return rows


def habits(root: Path | str) -> list[str]:
    """``- [ ] habit`` lines under ``## Habits`` in each area's ``CONTEXT.md``, unticked."""
    out = []
    for path in sorted((Path(root) / layout.AREAS).glob("*/CONTEXT.md")):
        inside = False
        for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
            if line.startswith("#"):
                inside = line.strip().lower() == "## habits"
            elif inside and _HABIT.match(line):
                out.append("- [ ] " + line[6:].strip())
    return out


def inbox(root: Path | str) -> list[dict]:
    """Inbox items: ``{"kind": "line", "text"}`` per ``- `` line of inbox.md, ``{"kind": "file", "text", "ref"}``
    per other note."""
    items = []
    path = Path(root) / INBOX_MD
    if path.is_file():
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.startswith("- ") and line[2:].strip():
                items.append({"kind": "line", "text": line[2:].strip()})
    base = Path(root) / layout.INBOX
    for note in sorted(base.glob("*.md")) if base.is_dir() else []:
        if note.name != "inbox.md" and note.is_file() and not note.is_symlink():
            items.append({"kind": "file", "text": note.stem, "ref": note.relative_to(root).as_posix()})
    return items


def _target(root: Path, dest: str) -> Path:
    pure = PurePosixPath(dest)
    if pure.is_absolute() or ".." in pure.parts or "\\" in dest or not pure.parts or pure.parts[0] not in TARGETS \
            or len(pure.parts) > (2 if pure.parts[0] in (layout.PROJECTS, layout.AREAS) else 1):
        raise ValueError("not a PARA folder")
    return root / pure


def file_item(root: Path | str, item: dict, dest: str) -> str:
    """Move one Inbox item to ``dest`` (``1-Projects/<p>``, ``2-Areas/<a>``, ``3-Resources``, ``4-Archive``); in a
    project or area it becomes a task. The new vault-relative path."""
    root = Path(root)
    folder = _target(root, dest)
    if folder.parent.name in (layout.PROJECTS, layout.AREAS):
        folder = folder / "tasks"
    if item.get("kind") == "file":
        source = root / item["ref"]
        target = _free(folder, source.stem)
        folder.mkdir(parents=True, exist_ok=True)
        os.replace(source, target)
        return target.relative_to(root).as_posix()
    title = item["text"]
    note = notes.Note(meta={"type": "task", "title": title, "status": "todo"}, body=f"# {title}\n") \
        if folder.name == "tasks" else notes.Note(body=f"# {title}\n")
    if folder.name == "tasks":
        note.meta["project"] = folder.parent.name
    target = _free(folder, layout.slug(title))
    store.write(target, note, None)
    _drop_line(root / INBOX_MD, title)
    return target.relative_to(root).as_posix()


def _free(folder: Path, stem: str) -> Path:
    for n in range(1, 1000):
        path = folder / (f"{stem}.md" if n == 1 else f"{stem}-{n}.md")
        if not path.exists():
            return path
    raise ValueError("no free name")


def _drop_line(path: Path, text: str) -> None:
    note, stamp = store.read(path)
    lines = note.body.splitlines(keepends=True)
    gone = next(i for i, line in enumerate(lines) if line.startswith("- ") and line[2:].strip() == text)
    note.body = "".join(lines[:gone] + lines[gone + 1:])
    store.write(path, note, stamp)
