"""SECOND-BRAIN.1 phase 7: the PARA views read from the vault, and Inbox filing. No Tk.

``areas``: each project and area with its goal and next step (``CONTEXT.md`` ``goal``/``next``; no ``next``, the
first open task's ``next`` or title). ``waiting``: open tasks with ``waiting:``. ``habits``: ``- [ ]`` lines under
``## Habits`` in an area's ``CONTEXT.md``. ``inbox``: the ``- `` lines of ``0-Inbox/inbox.md`` and the other notes
in ``0-Inbox``; ``file_item`` moves one to a PARA folder, only when you ask.

Reads also recognize Obsidian-style buckets (``10 - Projects``, ``20 - Areas``, ``30 - Resources``,
``40 - Archive``, ``zz_archive``) and a nested ``cli-avatars-dungeon/`` that holds the standard folders.
Filing still writes the standard ``1-Projects`` … ``4-Archive`` names. Reading never renames or edits a note.
"""

from __future__ import annotations

import os
import re
from pathlib import Path, PurePosixPath

from vault import layout, notes, store

INBOX_MD = f"{layout.INBOX}/inbox.md"
TARGETS = (layout.PROJECTS, layout.AREAS, layout.RESOURCES, layout.ARCHIVE)
DUNGEON = "cli-avatars-dungeon"
_HABIT = re.compile(r"^- \[[ xX]\] .+")
_HEADING = re.compile(r"^\s{0,3}#{1,6}\s+(\S.*?)\s*#*\s*$")
_DIGIT_PREFIX = re.compile(r"^\d+[\s._\-\u2013\u2014]*")
_ZED_PREFIX = re.compile(r"^[zZ]{1,4}[\s._\-\u2013\u2014]+")
_RESERVED_NOTES = {"context.md", "agents.md", "readme.md", "task.md", "chat.md"}
_BUCKET_WORDS = {"project": layout.PROJECTS, "projects": layout.PROJECTS, "area": layout.AREAS, "areas": layout.AREAS,
                 "resource": layout.RESOURCES, "resources": layout.RESOURCES, "archive": layout.ARCHIVE}


def _meta(path: Path) -> dict:
    try:
        return store.head(path).meta
    except OSError:
        return {}


def _text(value: object) -> str:
    return value.strip() if isinstance(value, str) else ""


def canonical_para(name: str) -> str | None:
    """The standard bucket (``1-Projects`` … ``4-Archive``) a folder name belongs to, or ``None``.

    ``1-Projects`` and ``10 - Projects`` are both Projects; ``zz_archive`` and ``40 - Archive`` are both Archive.
    ``00 - Home`` and a bare ``zzarchive`` are not buckets.
    """
    text = name.strip()
    if not text:
        return None
    lowered = text.lower()
    for canon in TARGETS:
        if lowered == canon.lower():
            return canon
    rest = text
    numbered = _DIGIT_PREFIX.match(text)
    if numbered:
        rest = text[numbered.end():]
    else:
        zed = _ZED_PREFIX.match(text)
        if zed:
            rest = text[zed.end():]
    return _BUCKET_WORDS.get(rest.lower())


def is_note(path: Path) -> bool:
    """A markdown note worth listing: not a chat, dotfile, symlink, or a reserved companion (``CONTEXT.md`` …)."""
    name = path.name
    return (bool(name) and path.is_file() and not path.is_symlink() and name.lower().endswith(".md")
            and not name.startswith(".") and not name.lower().endswith(".chat.md")
            and name.lower() not in _RESERVED_NOTES)


def note_title(path: Path, meta: dict, body: str) -> str:
    """Frontmatter ``title``, else the first markdown heading, else the file stem."""
    title = meta.get("title")
    if title not in (None, "") and not isinstance(title, (list, dict)):
        return " ".join(str(title).split())[:200]
    for line in body.splitlines():
        found = _HEADING.match(line)
        if found:
            return " ".join(found.group(1).split())[:200]
    return path.stem


def _holds_para(base: Path) -> bool:
    try:
        children = list(base.iterdir())
    except OSError:
        return False
    return any(child.is_dir() and not child.is_symlink() and canonical_para(child.name) for child in children)


def _scan_bases(root: Path) -> list[Path]:
    """The vault itself, plus ``cli-avatars-dungeon/`` when that folder holds PARA buckets."""
    if not root.is_dir():
        return []
    bases = [root]
    nested = root / DUNGEON
    try:
        same = nested.resolve() == root.resolve()
    except OSError:
        same = False
    if nested.is_dir() and not nested.is_symlink() and not same and _holds_para(nested):
        bases.append(nested)
    return bases


def para_dirs(root: Path | str, kinds: tuple[str, ...] | None = None) -> list[tuple[str, Path]]:
    """``(canonical, folder)`` for every PARA bucket under the vault and its dungeon, each directory once.

    Canonical is ``1-Projects``, ``2-Areas``, ``3-Resources`` or ``4-Archive``. Symlinked buckets are skipped.
    """
    root = Path(root)
    want = set(kinds or TARGETS)
    ranked = []
    seen: set[Path] = set()
    for base in _scan_bases(root):
        try:
            children = list(base.iterdir())
        except OSError:
            continue
        for child in children:
            if not child.is_dir() or child.is_symlink():
                continue
            canon = canonical_para(child.name)
            if canon not in want:
                continue
            try:
                key = child.resolve()
            except OSError:
                continue
            if key in seen:
                continue
            seen.add(key)
            try:
                rel = child.relative_to(root).as_posix()
            except ValueError:
                continue
            ranked.append((TARGETS.index(canon), rel, canon, child))
    ranked.sort()
    return [(canon, path) for _index, _rel, canon, path in ranked]


def tasks(folder: Path) -> list[tuple[Path, dict]]:
    """The task notes of one project or area folder, by file name, with their frontmatter."""
    found = sorted(p for p in (folder / "tasks").glob("*.md")
                   if p.is_file() and not p.name.endswith(".chat.md") and not p.name.startswith("."))
    return [(p, _meta(p)) for p in found]


def _folder_rows(base: Path, kind: str) -> list[dict]:
    try:
        folders = [p for p in base.iterdir() if p.is_dir() and not p.name.startswith(".") and p.name != "_templates"]
    except OSError:
        return []
    rows = []
    for folder in sorted(folders, key=lambda p: p.name):
        context = folder / "CONTEXT.md"
        meta = _meta(context) if context.is_file() else {}
        open_ = [m for _p, m in tasks(folder) if m.get("status") != "done"]
        step = _text(meta.get("next")) or next((_text(m.get("next")) for m in open_ if _text(m.get("next"))), "")
        step = step or next((_text(m.get("title")) for m in open_ if _text(m.get("title"))), "")
        rows.append({"kind": kind, "name": folder.name, "goal": _text(meta.get("goal")), "next": step,
                     "open": len(open_)})
    return rows


def _note_rows(base: Path, kind: str) -> list[dict]:
    try:
        files = [p for p in base.iterdir() if is_note(p)]
    except OSError:
        return []
    rows = []
    for path in sorted(files, key=lambda p: p.name):
        try:
            note = store.head(path)
        except OSError:
            continue
        rows.append({"kind": kind, "name": note_title(path, note.meta, note.body),
                     "goal": _text(note.meta.get("goal")), "next": _text(note.meta.get("next")), "open": 0})
    return rows


def areas(root: Path | str) -> list[dict]:
    """Projects then areas: kind, name, goal, next step, open task count."""
    rows = []
    for kind, canon in (("project", layout.PROJECTS), ("area", layout.AREAS)):
        for _canon, base in para_dirs(root, (canon,)):
            rows.extend(_folder_rows(base, kind))
            rows.extend(_note_rows(base, kind))
    return rows


def waiting(root: Path | str) -> list[dict]:
    """Open tasks whose frontmatter has ``waiting:``, from every project and area bucket."""
    root = Path(root)
    found: list[tuple[str, str, str]] = []
    seen: set[str] = set()

    def add(path: Path, meta: dict) -> None:
        if path.is_symlink() or not _text(meta.get("waiting")) or meta.get("status") == "done":
            return
        try:
            ref = path.relative_to(root).as_posix()
        except ValueError:
            return
        if ref in seen:
            return
        seen.add(ref)
        found.append((ref, _text(meta.get("title")) or path.stem, _text(meta.get("waiting"))))

    for canon in (layout.PROJECTS, layout.AREAS):
        for _canon, base in para_dirs(root, (canon,)):
            try:
                children = list(base.iterdir())
            except OSError:
                continue
            for child in children:
                if child.is_dir() and not child.name.startswith("."):
                    for path, meta in tasks(child):
                        add(path, meta)
                elif is_note(child):
                    add(child, _meta(child))
    found.sort()
    return [{"ref": ref, "title": title, "waiting": waiting_on} for ref, title, waiting_on in found]


def habits(root: Path | str) -> list[str]:
    """``- [ ] habit`` lines under ``## Habits`` in each area's ``CONTEXT.md``, unticked."""
    paths = []
    seen: set[Path] = set()
    for _canon, base in para_dirs(root, (layout.AREAS,)):
        for path in base.glob("*/CONTEXT.md"):
            if not path.is_file():
                continue
            try:
                key = path.resolve()
            except OSError:
                continue
            if key in seen:
                continue
            seen.add(key)
            paths.append(path)
    out = []
    for path in sorted(paths, key=lambda item: item.as_posix()):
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
