"""MVP.4: a task's note as the detail panel edits it: text, closing checklist, related notes. No Tk.

The note of a listed entry is the file itself, or a room folder's ``<folder>.md`` beside it, else its ``TASK.md``.
Its room folder (``room_dir``) holds what hangs off the task: related notes, ``exchange.md`` and ``resources/``; the
reader lists none of them as a task. The checklist is the ``- [ ]`` / ``- [x]`` lines under ``## Checklist de cierre``;
related notes are linked under ``## Notas relacionadas`` with a relative markdown link.
"""

from __future__ import annotations

import re
from pathlib import Path

from vault import store
from vault.room_folder import TASK

CHECKLIST = "Checklist de cierre"
RELATED = "Notas relacionadas"
_ITEM = re.compile(r"^(\s*[-*] \[)([ xX])(\]\s?)(.*)$")
_SLUG = re.compile(r"[^a-z0-9]+")
_FRONT = re.compile(r"\A---\r?\n(?:.*\r?\n)*?---[ \t]*(?:\r?\n|\Z)(?:[ \t]*\r?\n)*")


def note_path(root: Path | str, rel: str) -> Path:
    """The file the panel edits for the vault entry ``rel``; ``ValueError`` for a path that leaves the vault."""
    root = Path(root)
    if not rel or rel.startswith(("/", "\\")) or "\\" in rel or ".." in rel.split("/"):
        raise ValueError("not a vault path")
    path = root / rel
    if path.is_dir():
        beside = path.with_name(path.name + ".md")
        return beside if beside.is_file() else path / TASK
    return path


def room_dir(note: Path) -> Path:
    """The task's own folder: ``x.md`` → ``x/``; a ``TASK.md`` or ``CONTEXT.md`` → its folder."""
    note = Path(note)
    if note.name in (TASK, "CONTEXT.md"):
        return note.parent
    return note.with_suffix("")


def load(path: Path | str) -> tuple[str, store.Stamp | None]:
    """The note's text and stamp; a missing file is ``("", None)``."""
    try:
        data = Path(path).read_bytes()
    except FileNotFoundError:
        return "", None
    if len(data) > store.MAX_NOTE:
        raise ValueError("note is over 1 MB")
    return data.decode("utf-8"), store.stamp_of(data)


def save(path: Path | str, text: str, stamp: store.Stamp | None) -> store.Stamp:
    """Atomic write when the file is still ``stamp``; raises ``store.Changed`` otherwise."""
    return store.write(path, text, stamp)


def split(text: str) -> tuple[str, str]:
    """``(frontmatter with the blank lines after it, body)``; ``("", text)`` without a closed ``---`` block."""
    if not text.startswith("---"):
        return "", text
    hit = _FRONT.match(text)
    return (hit.group(0), text[hit.end():]) if hit else ("", text)


def checklist(text: str) -> list[tuple[bool, str]]:
    """``(done, text)`` per item of the closing checklist."""
    return [(mark != " ", label) for _i, mark, label in _items(text)]


def add_item(text: str, label: str) -> str:
    """``text`` with ``- [ ] label`` at the end of the checklist (the section is made when missing)."""
    label = " ".join(label.split())
    if not label:
        return text
    return _append(text, CHECKLIST, f"- [ ] {label}")


def toggle(text: str, index: int) -> str:
    """``text`` with checklist item ``index`` ticked or unticked; line endings kept."""
    lines = text.splitlines(keepends=True)
    found = _items(text)
    if not 0 <= index < len(found):
        raise IndexError(index)
    at, mark, _label = found[index]
    hit = _ITEM.match(lines[at].rstrip("\r\n"))
    tail = lines[at][len(lines[at].rstrip("\r\n")):]
    lines[at] = f"{hit.group(1)}{' ' if mark != ' ' else 'x'}{hit.group(3)}{hit.group(4)}{tail}"
    return "".join(lines)


def add_related(note: Path | str, text: str, title: str) -> tuple[str, Path]:
    """Create ``<room>/<slug>.md`` titled ``title``; ``(text with its link, new path)``. Never overwrites."""
    note, title = Path(note), " ".join(title.split())[:120]
    if not title:
        raise ValueError("empty title")
    folder = room_dir(note)
    base = _SLUG.sub("-", title.casefold()).strip("-")[:60] or "nota"
    path, n = folder / f"{base}.md", 2
    while path.exists():
        path, n = folder / f"{base}-{n}.md", n + 1
    store.write(path, f"# {title}\n\n", None)
    link = path.relative_to(note.parent).as_posix()
    return _append(text, RELATED, f"- [{title}]({link})"), path


def _items(text: str) -> list[tuple[int, str, str]]:
    out, inside = [], False
    for i, line in enumerate(text.splitlines()):
        if line.startswith("#"):
            inside = line.lstrip("#").strip().casefold() == CHECKLIST.casefold()
            continue
        hit = _ITEM.match(line) if inside else None
        if hit:
            out.append((i, hit.group(2), hit.group(4)))
    return out


def _append(text: str, section: str, line: str) -> str:
    """``line`` after the last list line of ``## section``; the section goes at the end when missing."""
    nl = "\r\n" if "\r\n" in text else "\n"
    lines = text.splitlines()
    start = next((i for i, row in enumerate(lines)
                  if row.startswith("#") and row.lstrip("#").strip().casefold() == section.casefold()), None)
    if start is None:
        body = text.rstrip("\r\n")
        return f"{body}{nl}{nl}## {section}{nl}{nl}{line}{nl}" if body else f"## {section}{nl}{nl}{line}{nl}"
    end = start + 1
    for i in range(start + 1, len(lines)):
        if lines[i].startswith("#"):
            break
        if lines[i].lstrip().startswith(("- ", "* ")):
            end = i + 1
    if end == start + 1:
        lines.insert(end, "")
        end += 1
    lines.insert(end, line)
    return nl.join(lines) + nl
