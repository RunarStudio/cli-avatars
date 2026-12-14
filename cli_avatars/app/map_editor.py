"""DUNGEON-MAP.6: the map editor's state, in tiles. No Tk.

On, a press on a project or task room starts a drag: a project takes every room under it, a task goes alone (its
subtasks stay where they are). ``move`` sets the step and the ghost, each moving room with whether it may stand
there (``map_edit.fits``); ``drop`` writes through ``map_edit`` (checked whole, atomic) or refuses with why and writes
nothing. ``check`` runs the whole check for the step the pointer rests on (a dry run), so the ghost turns red where
the corridor finds no way. ``reset_room``, ``reset_layout`` and ``undo`` take the same path; every applied write can
be undone.
"""

from __future__ import annotations

from pathlib import Path

from cli_avatars.app import map_edit

UNDO_KEEP = 20


class Editor:
    def __init__(self, root: Path | str) -> None:
        self.root = root
        self.on = False
        self.ghost: list[tuple[tuple[int, int, int, int], bool]] = []
        self.why = ""
        self._rooms: dict = {}
        self._drag: dict | None = None
        self._undo: list[dict] = []

    @property
    def can_undo(self) -> bool:
        return bool(self._undo)

    def toggle(self, on: bool | None = None) -> bool:
        self.on = (not self.on) if on is None else bool(on)
        self.cancel()
        return self.on

    def room_at(self, u: float, v: float) -> str | None:
        """The project or task room whose tiles hold ``(u, v)``."""
        self._rooms = {r["id"]: r for r in map_edit.read(self.root)["rooms"]}
        for rid, room in self._rooms.items():
            (ru, rv), (w, h) = room["position"], room["tiles"]
            if room["kind"] in map_edit.KIND_SIZES and ru <= u < ru + w and rv <= v < rv + h:
                return rid
        return None

    def titles(self) -> dict[str, str]:
        """Room id to the title the map shows, from the last read."""
        return {rid: room["title"] for rid, room in self._rooms.items()}

    def press(self, u: float, v: float) -> bool:
        """Start a drag on the room under ``(u, v)``; False (the press is not the editor's) when off or on none."""
        self.cancel()
        rid = self.room_at(u, v) if self.on else None
        if rid is None:
            return False
        members = [rid]
        while self._rooms[rid]["kind"] == "project":
            more = [r["id"] for r in self._rooms.values() if r["parent"] in members and r["id"] not in members
                    and r["kind"] == "task"]
            if not more:
                break
            members += more
        self._drag = {"id": rid, "members": members, "start": (u, v), "step": (0, 0), "checked": None}
        return True

    def move(self, u: float, v: float) -> None:
        drag = self._drag
        if drag is None:
            return
        step = (round(u - drag["start"][0]), round(v - drag["start"][1]))
        if step == drag["step"] and self.ghost:
            return
        drag["step"], drag["checked"] = step, None
        moves = {rid: self._at(rid, step) for rid in drag["members"]}
        self.why = map_edit.fits(self._rooms, moves) if step != (0, 0) else ""
        self.ghost = [((*at, *self._rooms[rid]["tiles"]), not self.why) for rid, at in moves.items()]

    def check(self) -> None:
        """The whole check for the current step (``map_edit.reorganize``, dry); the ghost and ``why`` follow it."""
        drag = self._drag
        if drag is None or drag["step"] in ((0, 0), drag["checked"]) or self.why:
            return
        drag["checked"] = drag["step"]
        got = map_edit.reorganize(self.root, self._items(drag), dry=True)
        self.why = got["why"]
        self.ghost = [(rect, got["ok"]) for rect, _ok in self.ghost]

    def drop(self) -> dict | None:
        """Write the drag's move, or refuse it; None when there was no drag or it never left its spot."""
        drag, why = self._drag, self.why
        self.cancel()
        if drag is None or drag["step"] == (0, 0):
            return None
        if why:
            return {"ok": False, "why": why}
        items = self._items(drag)
        return self._write(lambda: map_edit.reorganize(self.root, items))

    def cancel(self) -> None:
        self._drag, self.ghost, self.why = None, [], ""

    def reset_room(self, rid: str) -> dict:
        return self._write(lambda: map_edit.reset(self.root, rid))

    def reset_layout(self) -> dict:
        return self._write(lambda: map_edit.reorganize(self.root, clear=True))

    def undo(self) -> dict:
        if not self._undo:
            return {"ok": False, "why": "nothing to undo"}
        got = map_edit.restore(self.root, self._undo[-1])
        if got["ok"]:
            self._undo.pop()
        return got

    def _write(self, write) -> dict:
        before = map_edit.snapshot(self.root)
        got = write()
        if got["ok"]:
            self._undo = (self._undo + [before])[-UNDO_KEEP:]
        return got

    def _items(self, drag: dict) -> list[dict]:
        """The drag as ``reorganize`` items: a task's subtasks stay where they are."""
        rid = drag["id"]
        items = [{"id": rid, "position": self._at(rid, drag["step"])}]
        if self._rooms[rid]["kind"] == "task":
            items += [{"id": r["id"], "position": r["position"]} for r in self._rooms.values() if r["parent"] == rid]
        return items

    def _at(self, rid: str, step: tuple[int, int]) -> list[int]:
        u, v = self._rooms[rid]["position"]
        return [u + step[0], v + step[1]]
