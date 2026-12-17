"""MVP.4: the detail panel's draft of a task note: autosave every N minutes, save on close, flush before a Wake. No Tk.

``ui.autosave_min`` (1–120, default 5) sets the interval. A save goes through ``vault.store``'s stamp: when the file
changed on disk and you have no unsaved edit, the draft reloads it; with an unsaved edit nothing is written and the
draft reports a conflict, keeping your text until you pick Reload or Overwrite.
"""

from __future__ import annotations

import time
from pathlib import Path

from vault import store, task_note

DEFAULT_MIN = 5
MIN_RANGE = (1, 120)
SAVED, CLEAN, RELOADED, CONFLICT = "saved", "clean", "reloaded", "conflict"


def autosave_s(config: object) -> float:
    """``ui.autosave_min`` in seconds; a missing or bad value is ``DEFAULT_MIN``."""
    ui = config.get("ui") if isinstance(config, dict) else None
    raw = ui.get("autosave_min") if isinstance(ui, dict) else None
    ok = isinstance(raw, (int, float)) and not isinstance(raw, bool) and MIN_RANGE[0] <= raw <= MIN_RANGE[1]
    return float(raw if ok else DEFAULT_MIN) * 60.0


class Draft:
    """The note text on screen against the file on disk."""

    def __init__(self, path: Path | str, every_s: float = DEFAULT_MIN * 60.0, clock=time.monotonic):
        self.path = Path(path)
        self.every_s = every_s
        self._clock = clock
        self.text, self._stamp = task_note.load(self.path)
        self.dirty = False
        self.conflict = False
        self._since = clock()

    def edit(self, text: str) -> None:
        if text != self.text:
            if not self.dirty:
                self._since = self._clock()
            self.text, self.dirty = text, True

    def due(self) -> bool:
        """An unsaved edit older than the interval."""
        return self.dirty and not self.conflict and self._clock() - self._since >= self.every_s

    def tick(self) -> str:
        """The autosave timer's call: saves when ``due``."""
        return self.flush() if self.due() else CLEAN

    def flush(self) -> str:
        """Write now when there is an edit (close, Wake); ``saved``, ``clean``, ``reloaded`` or ``conflict``."""
        on_disk = store.current(self.path)
        if not self.dirty:
            if on_disk != self._stamp:
                self.reload()
                return RELOADED
            return CLEAN
        if self.conflict:
            return CONFLICT
        try:
            self._stamp = task_note.save(self.path, self.text, self._stamp)
        except store.Changed:
            self.conflict = True
            return CONFLICT
        self.dirty, self._since = False, self._clock()
        return SAVED

    def reload(self) -> None:
        """Drop the edit, take the file as it is now."""
        self.text, self._stamp = task_note.load(self.path)
        self.dirty = self.conflict = False
        self._since = self._clock()

    def overwrite(self) -> str:
        """Keep your text over the file's newer one."""
        self._stamp = store.current(self.path)
        self.conflict = False
        return self.flush()
