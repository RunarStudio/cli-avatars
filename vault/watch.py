"""VAULT.2: the vault watcher. One stat per task note and chat per poll, no reads (mtime poll). No Tk.

An Obsidian edit, a sync from another PC and the app's own writes all show up the same way.
"""

from __future__ import annotations

import stat
from pathlib import Path

from vault import layout

EVERY_S = 2.0


class Watcher:
    """``poll()`` gives the vault-relative paths of task notes and chats added, changed or removed since the last."""

    def __init__(self, root: Path | str) -> None:
        self.root = Path(root)
        self._seen: dict[str, tuple[int, int]] = {}

    def scan(self) -> dict[str, tuple[int, int]]:
        found = {}
        for part in (layout.PROJECTS, layout.AREAS):
            for path in (self.root / part).glob("*/tasks/*.md"):
                try:
                    info = path.lstat()
                except OSError:
                    continue
                if stat.S_ISLNK(info.st_mode):
                    continue
                found[path.relative_to(self.root).as_posix()] = (info.st_mtime_ns, info.st_size)
        return found

    def poll(self) -> set[str]:
        now = self.scan()
        changed = {k for k in now.keys() | self._seen.keys() if now.get(k) != self._seen.get(k)}
        self._seen = now
        return changed
