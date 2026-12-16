"""CHAT-INDEX.1: a project's room folders as one SQLite index with a room column. Stdlib only, no Tk.

A project folder holds its room (``TASK.md``, ``chat.md``, ``tools.md``, ``resources/``) and one room per task under
``tasks/<slug>/``. Each text file is cut into chunks, redacted and kept with its project-relative path; a binary in
``resources/`` is kept as its name and metadata only. ``sync`` compares each file's mtime and size with what was
indexed and redoes only the files that changed. ``put`` keeps app data (notes, decisions, the digest) keyed by hash.
FTS5 is probed on open; without it the same table is searched by name and text. The database is a rebuildable cache
for the app data dir; symlinks are never followed.
"""

from __future__ import annotations

import hashlib
import os
import re
import sqlite3
import time
from pathlib import Path

from redaction import redact

SCHEMA = 1
ROOM_FILES = {"TASK.md": "task", "CONTEXT.md": "task", "tools.md": "tools", "chat.md": "chat"}
RESOURCES = "resources"
TEXT_SUFFIXES = {".md", ".txt", ".csv", ".json", ".yaml", ".yml", ".toml", ".ini", ".log", ".py", ".js", ".ts",
                 ".html", ".css", ".xml", ".sql", ".sh", ".ps1", ".rst"}
MAX_BYTES = 256 * 1024
MAX_FILES = 2000
MAX_DEPTH = 3
CHUNK = 700
_CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f​-‏‪-‮⁦-⁩﻿]")
_ENTRY = re.compile(r"(?m)^(?=### \d{2}:\d{2} · )")


def fts5_available(conn: sqlite3.Connection) -> bool:
    try:
        conn.execute("CREATE VIRTUAL TABLE temp.fts5_probe USING fts5(x)")
        conn.execute("DROP TABLE temp.fts5_probe")
        return True
    except sqlite3.Error:
        return False


def clean(text: str) -> str:
    """Redacted, without control or direction characters; newlines kept."""
    return _CONTROL.sub("", redact(text.replace("\r\n", "\n")))


def chunks(text: str, chat: bool = False, size: int = CHUNK) -> list[str]:
    """Paragraphs packed up to ``size`` characters; a chat entry (``### HH:MM · who``) starts a new chunk."""
    out: list[str] = []
    for block in (_ENTRY.split(text) if chat else [text]):
        current = ""
        for para in re.split(r"\n\s*\n", block):
            para = para.strip()
            while len(para) > size:
                if current:
                    out.append(current)
                    current = ""
                out.append(para[:size])
                para = para[size:].strip()
            if not para:
                continue
            if current and len(current) + 2 + len(para) > size:
                out.append(current)
                current = para
            else:
                current = f"{current}\n\n{para}" if current else para
        if current:
            out.append(current)
    return [c for c in out if not re.fullmatch(r"#\s+[^\n]*", c)]


class Index:
    """``root`` is the project folder (``None``: app data only); ``db`` lives in the app data dir."""

    def __init__(self, db: Path | str, root: Path | str | None, fts: bool | None = None) -> None:
        Path(db).parent.mkdir(parents=True, exist_ok=True)
        self.root = Path(root) if root is not None else None
        self.conn = sqlite3.connect(str(db))
        self.fts = fts5_available(self.conn) if fts is None else bool(fts)
        mode = f"{SCHEMA}:{'fts5' if self.fts else 'plain'}"
        try:
            row = self.conn.execute("SELECT value FROM meta WHERE key = 'mode'").fetchone()
        except sqlite3.Error:
            row = None
        if row is None or row[0] != mode:
            self.conn.executescript("DROP TABLE IF EXISTS meta; DROP TABLE IF EXISTS docs; "
                                    "DROP TABLE IF EXISTS chunks;")
            self.conn.executescript(
                "CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);"
                "CREATE TABLE docs (path TEXT PRIMARY KEY, room TEXT, mtime REAL, size INTEGER, hash TEXT);"
                + ("CREATE VIRTUAL TABLE chunks USING fts5(text, cid UNINDEXED, path UNINDEXED, room UNINDEXED, "
                   "kind UNINDEXED, hash UNINDEXED, ts UNINDEXED, tokenize = 'unicode61 remove_diacritics 2');"
                   if self.fts else "CREATE TABLE chunks (text, cid, path, room, kind, hash, ts);"))
            self.conn.execute("INSERT INTO meta VALUES ('mode', ?)", (mode,))
            self.conn.commit()

    def close(self) -> None:
        self.conn.close()

    def sync(self) -> list[str]:
        """Reindex the files whose mtime or size changed, drop the vanished ones; their relative paths."""
        found = dict(self._files())
        known = {p: (m, s) for p, m, s in self.conn.execute("SELECT path, mtime, size FROM docs")
                 if not p.startswith("@")}
        changed = []
        for rel, (room, kind, path, mtime, size) in found.items():
            if known.get(rel) != (mtime, size):
                self._store(rel, room, self._read(kind, path, size), mtime, size, "")
                changed.append(rel)
        for rel in sorted(set(known) - set(found)):
            self._drop(rel)
            changed.append(rel)
        self.conn.commit()
        return sorted(changed)

    def put(self, room: str, name: str, kind: str, text: str, ts: float | None = None) -> bool:
        """App data as a document ``@<room>/<name>``; ``True`` when its text changed."""
        rel = f"@{room}/{name}"
        text = clean(text)
        digest = hashlib.sha1(text.encode("utf-8")).hexdigest()
        row = self.conn.execute("SELECT hash FROM docs WHERE path = ?", (rel,)).fetchone()
        if row is not None and row[0] == digest:
            return False
        stamp = time.time() if ts is None else ts
        self._store(rel, room, [(kind, c) for c in chunks(text)], stamp, len(text), digest)
        self.conn.commit()
        return True

    def add(self, rel: str) -> int:
        """CHAT-ATTACH.4: index one file under ``root`` now, only its chunks; how many (0: refused or gone)."""
        if self.root is None or not isinstance(rel, str) or rel.startswith(("/", "\\")) or ".." in rel.split("/"):
            return 0
        path, parts = self.root / rel, rel.split("/")
        room = parts[1] if parts[0] == "tasks" and len(parts) > 2 else ""
        folder = self.root / "tasks" / room if room else self.root
        kind = ROOM_FILES.get(path.name) if path.parent == folder else "resource"
        if kind is None or (kind == "resource" and RESOURCES not in parts):
            return 0
        if any(p.is_symlink() for p in [path, *path.parents] if p == self.root or self.root in p.parents):
            return 0
        try:
            info = path.lstat()
        except OSError:
            return 0
        if not path.is_file():
            return 0
        found = self._read(kind, path, info.st_size)
        self._store(rel, room, found, info.st_mtime, info.st_size, "")
        self.conn.commit()
        return len(found)

    def prune(self, room: str, prefix: str, keep: set[str]) -> int:
        """CHAT-CARD.5: drop the app data documents ``@<room>/<prefix>…`` not named in ``keep``; how many."""
        head = f"@{room}/"
        rows = self.conn.execute("SELECT path FROM docs WHERE substr(path, 1, ?) = ?",
                                 (len(head + prefix), head + prefix)).fetchall()
        gone = [path for (path,) in rows if path[len(head):] not in keep]
        for path in gone:
            self._drop(path)
        if gone:
            self.conn.commit()
        return len(gone)

    def chunks_of(self, rel: str) -> list[dict]:
        """CHAT-ATTACH.4: one document's chunks, as ``search`` gives them (``rank`` 1)."""
        names = ("text", "cid", "path", "room", "kind", "hash", "ts")
        rows = self.conn.execute(f"SELECT {', '.join(names)} FROM chunks WHERE path = ?", (rel,)).fetchall()
        return [{**dict(zip(names, r, strict=True)), "rank": 1.0} for r in rows]

    def search(self, terms: list[str], limit: int = 60) -> list[dict]:
        """Chunks matching any of ``terms`` (plain words), best first; ``rank`` grows with the match."""
        if not terms:
            return []
        names = ("text", "cid", "path", "room", "kind", "hash", "ts")
        if self.fts:
            query = " OR ".join(f'"{t}"' for t in terms)
            rows = self.conn.execute(f"SELECT {', '.join(names)}, bm25(chunks) FROM chunks WHERE chunks MATCH ? "
                                     "ORDER BY bm25(chunks) LIMIT ?", (query, limit)).fetchall()
            return [{**dict(zip(names, r[:-1], strict=True)), "rank": -r[-1]} for r in rows]
        hits = []
        for row in self.conn.execute(f"SELECT {', '.join(names)} FROM chunks"):
            item = dict(zip(names, row, strict=True))
            text, name = item["text"].lower(), item["path"].rsplit("/", 1)[-1].lower()
            rank = sum(2 * (t in name) + (t in text) for t in terms)
            if rank:
                hits.append({**item, "rank": float(rank)})
        hits.sort(key=lambda h: (h["rank"], h["ts"]), reverse=True)
        return hits[:limit]

    def stats(self) -> dict:
        docs = self.conn.execute("SELECT count(*) FROM docs").fetchone()[0]
        return {"docs": docs, "chunks": self.conn.execute("SELECT count(*) FROM chunks").fetchone()[0]}

    def _files(self):
        """``(rel, (room, kind, path, mtime, size))`` for every indexable file, never through a symlink."""
        if self.root is None or not self.root.is_dir() or self.root.is_symlink():
            return
        rooms = [("", self.root)]
        tasks = self.root / "tasks"
        if tasks.is_dir() and not tasks.is_symlink():
            rooms += sorted((p.name, p) for p in tasks.iterdir() if p.is_dir() and not p.is_symlink())
        count = 0
        for room, folder in rooms:
            files = [(ROOM_FILES[name], folder / name) for name in ROOM_FILES]
            for kind, path in files + [("resource", p) for p in self._resources(folder / RESOURCES)]:
                try:
                    info = path.lstat()
                except OSError:
                    continue
                if path.is_symlink() or not path.is_file() or count >= MAX_FILES:
                    continue
                count += 1
                yield path.relative_to(self.root).as_posix(), (room, kind, path, info.st_mtime, info.st_size)

    def _resources(self, folder: Path, depth: int = 0):
        if depth > MAX_DEPTH or folder.is_symlink() or not folder.is_dir():
            return
        try:
            entries = sorted(os.scandir(folder), key=lambda e: e.name)
        except OSError:
            return
        for entry in entries:
            if entry.is_symlink():
                continue
            if entry.is_dir(follow_symlinks=False):
                yield from self._resources(Path(entry.path), depth + 1)
            elif entry.is_file(follow_symlinks=False):
                yield Path(entry.path)

    def _read(self, kind: str, path: Path, size: int) -> list[tuple[str, str]]:
        name = path.name
        try:
            with open(path, "rb") as handle:
                if kind == "chat" and size > MAX_BYTES:
                    handle.seek(size - MAX_BYTES)
                data = handle.read(MAX_BYTES)
        except OSError:
            return []
        if kind == "resource" and (path.suffix.lower() not in TEXT_SUFFIXES or b"\0" in data[:4096]):
            return [("file", clean(f"{name} · {path.suffix.lower().lstrip('.') or 'file'} · {size} bytes"))]
        text = clean(data.decode("utf-8", errors="replace"))
        return [(kind, c) for c in chunks(text, chat=kind == "chat")]

    def _store(self, rel: str, room: str, parts: list[tuple[str, str]], mtime: float, size: int,
               digest: str) -> None:
        self._drop(rel)
        self.conn.execute("INSERT INTO docs VALUES (?, ?, ?, ?, ?)", (rel, room, mtime, size, digest))
        self.conn.executemany("INSERT INTO chunks (text, cid, path, room, kind, hash, ts) VALUES (?, ?, ?, ?, ?, ?, ?)",
                              [(text, f"{rel}#{n}", rel, room, kind,
                                hashlib.sha1(text.encode("utf-8")).hexdigest()[:16], mtime)
                               for n, (kind, text) in enumerate(parts)])

    def _drop(self, rel: str) -> None:
        self.conn.execute("DELETE FROM docs WHERE path = ?", (rel,))
        self.conn.execute("DELETE FROM chunks WHERE path = ?", (rel,))
