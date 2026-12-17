"""T2716: a task's data in its room's ``resources/``: pasted text, links, tables, images and files. No Tk.

Every item is one plain file the AIs already read (Wake's handover, ``room_read``, the MCP room tools): text is
``.md``, a link ``<name>.link.md`` (title, then the URL), a table ``.csv``, an image ``.png``, a file keeps its own
type. Each write goes through ``chat_context.attach`` (plain names, allowed types, the size cap, no links, hash
dedupe). ``classify`` sorts what the clipboard holds; nothing here opens or fetches a URL.
"""

from __future__ import annotations

import csv
import io
import os
import re
import time
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlsplit

from chat_context import attach
from vault import store

LINK = ".link.md"
IMAGES = frozenset({".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp"})
OPEN = IMAGES | {".pdf", ".csv", ".md", ".txt"}  # never a script: a double-click type that could run
GRID_ROWS, GRID_COLS = 40, 12
MAX_CELL = 200
_URL = re.compile(r"^https?://\S+$", re.I)
_SLUG = re.compile(r"[^\w]+")


@dataclass(frozen=True)
class Item:
    name: str
    kind: str
    size: int
    mtime: float
    title: str
    host: str = ""
    url: str = ""


def classify(clip) -> tuple[str, object]:
    """``(kind, value)`` for what the clipboard holds: image, files, link, table, text or empty."""
    if clip is None:
        return "empty", None
    if isinstance(clip, (list, tuple)):
        return ("files", list(clip)) if clip else ("empty", None)
    if not isinstance(clip, str):
        return "image", clip
    text = clip.strip()
    if not text:
        return "empty", None
    if _URL.match(text) and urlsplit(text).hostname:
        return "link", text
    rows = table(clip)
    return ("table", rows) if rows else ("text", text)


def from_clipboard(text: str | None, grabbed) -> tuple[str, object]:
    """What a paste adds: copied files; a table or link in the text (a spreadsheet copy also holds a picture of the
    cells); else the image; else the text."""
    if isinstance(grabbed, (list, tuple)) and grabbed:
        return "files", list(grabbed)
    found = classify(text or "")
    if grabbed is not None and not isinstance(grabbed, (list, tuple)) and found[0] in ("text", "empty"):
        return "image", grabbed
    return found


def can_open(name: str) -> bool:
    """True for a type the system may open with its own app (no script, no page)."""
    return Path(name.lower()).suffix in OPEN


def editable(name: str) -> bool:
    """True for an item the panel edits as text (a table is edited as a grid)."""
    suffix = Path(name.lower()).suffix
    return suffix in attach.TYPES and suffix not in IMAGES | {".pdf", ".csv"}


def table(text: str) -> list[list[str]] | None:
    """Rows of a spreadsheet copy (tabs) or a CSV/semicolon block with one column count; else ``None``."""
    lines = [line for line in text.strip("\r\n").splitlines() if line.strip()]
    if not lines:
        return None
    if all("\t" in line for line in lines):
        rows = list(csv.reader(lines, delimiter="\t"))
        return _even(rows, 1)
    for sep in (",", ";"):
        if all(sep in line for line in lines):
            rows = _even(list(csv.reader(lines, delimiter=sep)), 2)
            # a spreadsheet's CSV has no space after its separators; prose has
            return rows if rows and all(len(c) <= MAX_CELL and c == c.strip() for r in rows for c in r) else None
    return None


def _even(rows: list[list[str]], least: int) -> list[list[str]] | None:
    """``rows`` when there are at least ``least`` of them, all of one width of two or more cells."""
    widths = {len(row) for row in rows}
    return rows if len(rows) >= least and len(widths) == 1 and widths.pop() >= 2 else None


def grid(rows: list[list[str]]) -> tuple[list[list[str]], bool]:
    """The rows the panel shows, padded square and capped at ``GRID_ROWS`` x ``GRID_COLS``; True when cut."""
    width = min(GRID_COLS, max((len(r) for r in rows), default=0))
    cut = len(rows) > GRID_ROWS or any(len(r) > GRID_COLS for r in rows)
    return [(r[:width] + [""] * (width - len(r[:width]))) for r in rows[:GRID_ROWS]], cut


def add(room: Path | str, kind: str, value, limit: int, when: float | None = None) -> list[attach.Attached]:
    """Save a classified value into the room's ``resources/``; ``attach.Rejected`` names why not."""
    stamp = time.strftime("%Y-%m-%d %H%M", time.localtime(time.time() if when is None else when))
    if kind == "files":
        return [attach.attach(source, _room(room), limit=limit) for source in value]
    if kind == "image":
        out = io.BytesIO()
        value.save(out, "PNG")
        return [_put(room, _slug(f"imagen {stamp}", "imagen") + ".png", out.getvalue(), limit)]
    if kind == "link":
        url = value.strip()
        host = urlsplit(url).hostname or "enlace"
        tail = [p for p in urlsplit(url).path.split("/") if p]
        title = f"{host} · {tail[-1]}" if tail else host
        return [_put(room, _slug(title, "enlace") + LINK, f"# {title}\n\n{url}\n", limit)]
    if kind == "table":
        return [_put(room, _slug(" ".join(value[0][:3]), "tabla") + ".csv", _csv(value), limit)]
    if kind == "text":
        first = value.strip().splitlines()[0] if value.strip() else ""
        return [_put(room, _slug(" ".join(first.split()[:6]), f"texto {stamp}") + ".md", value.rstrip() + "\n", limit)]
    return []


def items(room: Path | str) -> list[Item]:
    """The room's data, newest first (no hidden files, folders or links)."""
    try:
        entries = list(os.scandir(Path(room) / attach.RESOURCES))
    except OSError:
        return []
    out = []
    for entry in entries:
        if entry.name.startswith(".") or not entry.is_file(follow_symlinks=False):
            continue
        info = entry.stat(follow_symlinks=False)
        kind = kind_of(entry.name)
        title, url = _link(Path(entry.path)) if kind == "link" else (stem(entry.name), "")
        out.append(Item(entry.name, kind, info.st_size, info.st_mtime, title, urlsplit(url).hostname or "", url))
    return sorted(out, key=lambda i: (-i.mtime, i.name))


def kind_of(name: str) -> str:
    low = name.lower()
    if low.endswith(LINK):
        return "link"
    suffix = Path(low).suffix
    return ("table" if suffix == ".csv" else "image" if suffix in IMAGES
            else "text" if suffix in (".md", ".txt") else "file")


def stem(name: str) -> str:
    """The name without its type: what the user sees and renames."""
    return name[:-len(LINK)] if name.lower().endswith(LINK) else Path(name).stem


def suffix(name: str) -> str:
    return name[len(stem(name)):]


def path(room: Path | str, name: str) -> Path:
    """The item's file; ``attach.Rejected`` for a name that is not a plain item name or is not there."""
    target = _room(room) / attach.RESOURCES / attach.safe_name(name)
    if target.is_symlink() or not target.is_file():
        raise attach.Rejected("missing", "That item is gone.")
    return target


def rename(room: Path | str, name: str, new: str) -> str:
    """Rename an item, keeping its type; the new name. A taken name or a bad one is ``attach.Rejected``."""
    source = path(room, name)
    new = new.strip()
    if new.lower().endswith(suffix(name).lower()):
        new = new[:len(new) - len(suffix(name))]
    target = source.with_name(attach.safe_name(new.strip() + suffix(name)))
    if target.name.lower() != name.lower() and os.path.lexists(target):
        raise attach.Rejected("name", f"{target.name} already exists.")
    os.rename(source, target)
    return target.name


def delete(room: Path | str, name: str) -> None:
    path(room, name).unlink()


def read_text(room: Path | str, name: str) -> tuple[str, store.Stamp]:
    data = path(room, name).read_bytes()
    return data.decode("utf-8-sig", "replace"), store.stamp_of(data)


def save_text(room: Path | str, name: str, text: str, stamp: store.Stamp, limit: int) -> store.Stamp:
    """Write an edited item when it is still the file read (``store.Changed`` otherwise), within the size cap."""
    if len(text.encode("utf-8")) > limit:
        raise attach.Rejected("size", f"Too big: the limit is {attach.size_label(limit)}.")
    return store.write(path(room, name), text, stamp)


def read_table(room: Path | str, name: str) -> list[list[str]]:
    text = read_text(room, name)[0]
    return [row for row in csv.reader(io.StringIO(text, newline=""))]


def save_table(room: Path | str, name: str, rows: list[list[str]], limit: int) -> store.Stamp:
    return save_text(room, name, _csv(rows), read_text(room, name)[1], limit)


def _csv(rows: list[list[str]]) -> str:
    out = io.StringIO(newline="")
    csv.writer(out, lineterminator="\n").writerows(rows)
    return out.getvalue()


def _link(file: Path) -> tuple[str, str]:
    """``(title, url)`` of a link item: its ``# title`` line and its first web URL."""
    title, url = stem(file.name), ""
    try:
        lines = file.read_text("utf-8", "replace").splitlines()[:20]
    except OSError:
        return title, url
    for line in lines:
        if line.startswith("# ") and title == stem(file.name):
            title = line[2:].strip() or title
        elif not url and _URL.match(line.strip()):
            url = line.strip()
    return title, url


def _slug(text: str, fallback: str) -> str:
    return _SLUG.sub("-", text.lower()).strip("-_")[:60].strip("-_") or _SLUG.sub("-", fallback)


def _room(room: Path | str) -> Path:
    room = Path(room)
    if not room.is_symlink():
        room.mkdir(parents=True, exist_ok=True)
    return room


def _put(room: Path | str, name: str, payload: str | bytes, limit: int) -> attach.Attached:
    data = payload.encode("utf-8") if isinstance(payload, str) else payload
    return attach.attach_bytes(data, _room(room), name, limit)
