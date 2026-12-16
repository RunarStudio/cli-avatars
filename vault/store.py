"""VAULT.1: read and write vault notes. Atomic; never overwrites a file changed since it was read. No Tk.

``read`` gives a note and its ``Stamp`` (size + SHA-256 of the bytes, so a synced folder with coarse mtimes still
counts as changed); ``write`` takes that stamp back and raises ``Changed`` when the file is no longer the one read
(an Obsidian edit, a sync from another PC). ``write`` with no stamp only creates.
"""

from __future__ import annotations

import copy
import hashlib
import os
import tempfile
from dataclasses import dataclass
from pathlib import Path

from vault import layout, notes

MAX_NOTE = 1024 * 1024
# (path, size) -> (mark, note): ``head`` opens a note again only when it changed
_HEADS: dict[tuple[str, int], tuple[tuple, notes.Note]] = {}


class Changed(Exception):
    """The file changed under you (or already exists): nothing was written."""


@dataclass(frozen=True)
class Stamp:
    size: int
    digest: str


def stamp_of(data: bytes) -> Stamp:
    return Stamp(len(data), hashlib.sha256(data).hexdigest())


def read(path: Path | str) -> tuple[notes.Note, Stamp]:
    """The note and the stamp ``write`` needs. Raises ``OSError`` or ``ValueError`` (over 1 MB, not UTF-8)."""
    data = Path(path).read_bytes()
    if len(data) > MAX_NOTE:
        raise ValueError("note is over 1 MB")
    return notes.load(data.decode("utf-8")), stamp_of(data)


def current(path: Path | str) -> Stamp | None:
    try:
        return stamp_of(Path(path).read_bytes())
    except FileNotFoundError:
        return None


def write(path: Path | str, note: notes.Note | str, stamp: Stamp | None) -> Stamp:
    """Write ``note`` atomically when the file is still ``stamp`` (``None``: it must not exist yet)."""
    path = Path(path)
    data = (note if isinstance(note, str) else notes.dump(note)).encode("utf-8")
    if current(path) != stamp:
        raise Changed(path.name)
    path.parent.mkdir(parents=True, exist_ok=True)
    handle, temp = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(handle, "wb") as out:
            out.write(data)
        if current(path) != stamp:
            raise Changed(path.name)
        if stamp is None:
            try:
                os.link(temp, path)
            except FileExistsError:
                raise Changed(path.name) from None
            except OSError:
                os.replace(temp, path)
        else:
            os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)
    return stamp_of(data)


def new_task(root: Path | str, project: str, title: str, status: str = "todo", **extra) -> Path:
    """``1-Projects/<project>/tasks/<slug>.md`` with ``title``, ``status`` and ``extra`` keys; a taken name gets
    ``-2``, ``-3``…"""
    folder = layout.task_dir(root, project)
    base = layout.slug(title)
    note = notes.Note(meta={"type": "task", "title": title, "status": status, "project": layout.slug(project),
                            **extra}, body=f"# {title}\n")
    for n in range(1, 1000):
        path = folder / (f"{base}.md" if n == 1 else f"{base}-{n}.md")
        try:
            write(path, note, None)
            return path
        except Changed:
            continue
    raise Changed(base)


def tasks(root: Path | str, limit: int = 200) -> list[Path]:
    """Task notes (``1-Projects`` and ``2-Areas``, ``*/tasks/*.md``, not ``.chat.md``), newest first, at most
    ``limit``; one stat per file, no read."""
    found = []
    for part in (layout.PROJECTS, layout.AREAS):
        for path in (Path(root) / part).glob("*/tasks/*.md"):
            if path.name.endswith(".chat.md") or path.is_symlink():
                continue
            try:
                found.append((path.stat().st_mtime_ns, path))
            except OSError:
                continue
    found.sort(key=lambda row: (-row[0], str(row[1])))
    return [path for _, path in found[:limit]]


def head(path: Path | str, size: int = 4096) -> notes.Note:
    """The frontmatter of a note from its first ``size`` bytes (the body may be cut)."""
    key, now = (str(path), size), mark(path)
    seen = _HEADS.get(key)
    if seen is not None and now is not None and seen[0] == now:
        return copy.deepcopy(seen[1])
    with open(path, "rb") as handle:
        data = handle.read(size)
    note = notes.load(data.decode("utf-8", errors="replace"))
    if now is not None:
        _HEADS[key] = (now, copy.deepcopy(note))
    return note


def mark(path: Path | str) -> tuple[int, int, int] | None:
    """What says a file changed without opening it: mtime, size, inode; ``None`` when it is gone."""
    try:
        found = os.stat(path)
    except OSError:
        return None
    return (found.st_mtime_ns, found.st_size, found.st_ino)
