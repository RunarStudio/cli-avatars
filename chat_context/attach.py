"""CHAT-ATTACH.4: a file dropped or picked is copied into the room's ``resources/``. Pure Python, no Tk.

The name is validated (no ``..``, no absolute or drive path, no separator, no hidden, reserved or control-character
name), the type is on an allow-list, the size under a cap (``chat.attach_max_mb``, default 10 MB), and neither the
source, ``resources/`` nor the target is a symlink. The copy goes to a temporary file first; a file already there with
the same SHA-256 is reused (dedupe by hash), a same name with other content gets ``-2``, ``-3``… Nothing is opened
as anything but bytes, nothing is run.
"""

from __future__ import annotations

import hashlib
import os
import re
import secrets
import stat
import tempfile
from dataclasses import dataclass
from pathlib import Path

RESOURCES = "resources"
DEFAULT_MB = 10
MB_RANGE = (1, 100)
TYPES = frozenset({
    ".md", ".txt", ".csv", ".json", ".yaml", ".yml", ".toml", ".ini", ".log", ".rst", ".xml", ".sql",
    ".py", ".js", ".ts", ".html", ".css",
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".pdf",
})
MAX_NAME = 120
BLOCK = 1 << 16
_RESERVED = re.compile(r"(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$")
_BAD = re.compile(r'[\x00-\x1f\x7f<>:"/\\|?*]')
_NOTE = re.compile(r"^📎 attached: resources/([^\s/\\]+) · (\d+) bytes$")


class Rejected(ValueError):
    """``reason``: type, size, name, symlink, missing or folder."""

    def __init__(self, reason: str, message: str) -> None:
        super().__init__(message)
        self.reason = reason


@dataclass(frozen=True)
class Attached:
    name: str
    rel: str
    size: int
    sha256: str
    new: bool


def enabled(config: object) -> bool:
    """Attachments ride the chat redesign: on with ``chat.bubbles`` or ``chat.index``."""
    chat = config.get("chat") if isinstance(config, dict) else None
    return isinstance(chat, dict) and (chat.get("bubbles") is True or chat.get("index") is True)


def limit(config: object) -> int:
    """The size cap in bytes: ``chat.attach_max_mb`` (1–100), else ``DEFAULT_MB``."""
    chat = config.get("chat") if isinstance(config, dict) else None
    raw = chat.get("attach_max_mb") if isinstance(chat, dict) else None
    ok = isinstance(raw, int) and not isinstance(raw, bool) and MB_RANGE[0] <= raw <= MB_RANGE[1]
    return (raw if ok else DEFAULT_MB) * 1024 * 1024


def safe_name(name: str) -> str:
    """``name`` if it is one plain file name of an allowed type; else ``Rejected``."""
    if not isinstance(name, str) or not name or len(name) > MAX_NAME:
        raise Rejected("name", "That file name is empty or too long.")
    if ".." in re.split(r"[/\\]", name) or name.startswith(("/", "\\")) or re.match(r"^[A-Za-z]:", name):
        raise Rejected("name", "Only a plain file name is allowed: no folders, no .. and no absolute path.")
    if _BAD.search(name) or name.startswith(".") or name.endswith((".", " ")) or _RESERVED.match(name):
        raise Rejected("name", "That file name is not allowed.")
    if Path(name).suffix.lower() not in TYPES:
        raise Rejected("type", f"{Path(name).suffix or 'Files without a type'} can't be attached: "
                               "text, data, images and PDF only.")
    return name


def note(found: Attached) -> str:
    """The chat line an attachment leaves (no local path); ``parse_note`` reads it back."""
    return f"📎 attached: {RESOURCES}/{found.name} · {found.size} bytes"


def parse_note(text: str) -> tuple[str, int] | None:
    match = _NOTE.match(text.strip()) if isinstance(text, str) else None
    if match is None:
        return None
    try:
        return safe_name(match.group(1)), int(match.group(2))
    except Rejected:
        return None


def size_label(size: int) -> str:
    if size < 1024:
        return f"{size} B"
    return f"{size / 1024:.1f} KB" if size < 1024 * 1024 else f"{size / 1024 / 1024:.1f} MB"


def attach(source: Path | str, room: Path | str, name: str | None = None, limit: int = DEFAULT_MB << 20) -> Attached:
    """Copy ``source`` into ``room/resources/`` as ``name`` (default: its own); the copy or the twin already there."""
    source, room = Path(source), Path(room)
    name = safe_name(source.name if name is None else name)
    folder = room / RESOURCES
    if room.is_symlink() or folder.is_symlink():
        raise Rejected("symlink", "The room's resources folder is a link; nothing was copied.")
    if not room.is_dir():
        raise Rejected("folder", "This chat has no room folder.")
    folder.mkdir(exist_ok=True)
    try:
        info = os.lstat(source)
    except OSError:
        raise Rejected("missing", "That file is gone or can't be read.") from None
    if stat.S_ISLNK(info.st_mode):
        raise Rejected("symlink", "Links are not attached; drop the file itself.")
    if not stat.S_ISREG(info.st_mode):
        raise Rejected("missing", "Only files can be attached.")
    if info.st_size > limit:
        raise Rejected("size", f"Too big: {size_label(info.st_size)}, the limit is {size_label(limit)}.")
    part = folder / f".attach-{secrets.token_hex(6)}.part"
    digest, size = _copy(source, part, limit)
    try:
        twin = _twin(folder, digest, size, part)
        if twin is not None:
            return Attached(twin, f"{RESOURCES}/{twin}", size, digest, False)
        final = _free(folder, name)
        os.replace(part, folder / final)
        return Attached(final, f"{RESOURCES}/{final}", size, digest, True)
    finally:
        if part.exists():
            part.unlink()


def attach_bytes(data: bytes, room: Path | str, name: str, limit: int = DEFAULT_MB << 20) -> Attached:
    """``data`` saved as ``room/resources/<name>`` under the same rules as a dropped file."""
    safe_name(name)
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "payload"
        source.write_bytes(data)
        return attach(source, room, name=name, limit=limit)


def _copy(source: Path, part: Path, limit: int) -> tuple[str, int]:
    """Stream ``source`` to ``part`` with its hash; never follows a link, stops at ``limit``."""
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0)
    try:
        fd = os.open(source, flags)
    except OSError:
        raise Rejected("missing", "That file is gone or can't be read.") from None
    digest, size = hashlib.sha256(), 0
    with os.fdopen(fd, "rb") as src:
        if not stat.S_ISREG(os.fstat(src.fileno()).st_mode):
            raise Rejected("missing", "Only files can be attached.")
        with open(part, "xb") as out:
            while block := src.read(BLOCK):
                size += len(block)
                if size > limit:
                    out.close()
                    part.unlink()
                    raise Rejected("size", f"Too big: the limit is {size_label(limit)}.")
                digest.update(block)
                out.write(block)
    return digest.hexdigest(), size


def _twin(folder: Path, digest: str, size: int, part: Path) -> str | None:
    """The name of a file in ``folder`` with the same bytes, if any (same size first, then the hash)."""
    for entry in sorted(os.scandir(folder), key=lambda e: e.name):
        if entry.path == str(part) or entry.name.startswith(".") or not entry.is_file(follow_symlinks=False):
            continue
        if entry.stat(follow_symlinks=False).st_size != size:
            continue
        other = hashlib.sha256()
        with open(entry.path, "rb") as handle:
            while block := handle.read(BLOCK):
                other.update(block)
        if other.hexdigest() == digest:
            return entry.name
    return None


def _free(folder: Path, name: str) -> str:
    """``name``, or ``stem-2.ext``… when it is taken (by a file or a link)."""
    stem, suffix = Path(name).stem, Path(name).suffix
    candidate, n = name, 1
    while os.path.lexists(folder / candidate):
        n += 1
        candidate = f"{stem[:MAX_NAME - 8]}-{n}{suffix}"
    return candidate
