"""VAULT.1: with ``vault.root`` set the Dungeon opens with one room, the Atelier, and its orchestrator chat. No Tk.

The Atelier is the topic ``atelier``: Claude is its participant and its folder is ``brain.root``, else the vault. The floor shows only the
Atelier (``AtelierRooms``); nothing is saved for it. Opening the chat starts no CLI: Send or Enter does.
VAULT.2: each active task (``doing``, at most 3) gets a room east of the Atelier, re-read when the watcher sees a change.
"""

from __future__ import annotations

from pathlib import Path

from cli_avatars.app import forge, map_file, tiers
from cli_avatars.app import room_place as rp
from cli_avatars.app.atelier_stamp import structure
from cli_avatars.app.dungeon_rooms import load_layout
from cli_avatars.app.session_rooms import SessionRooms

NAME = "Atelier"
SIZE = (12, 9)
TASK_SIZE = (10, 8)
HALL = (4, 3)


def layout(tasks=()) -> dict:
    """The Atelier, dressed as ATELIER.1's backroom (the orchestrator's room), and a room per ``(title, slug)`` task in
    a row to the east, each joined to the one before by a short hall; the Forja to the south."""
    from cli_avatars.app.session_rooms import _CORRIDOR_LOOK, _SIMPLE_LOOKS, _shell

    w, h = SIZE
    room = {"name": NAME, "origin": [0, 0], "size": [w, h], "floor": 0, "structure": structure(w, h),
            "atelier": True, "prop_slots": {"bench": [7.3, 1]}, "kind": "main", "cli": "claude",
            "session": tiers.ATELIER}
    rooms, x = [room], w
    for n, (title, slug) in enumerate(tasks):
        (tw, th), (cw, ch) = TASK_SIZE, HALL
        hall = _shell(f"~task-{n}", (x, 3), (cw, ch), (0, 1), _CORRIDOR_LOOK)
        hall.update(corridor=True, session=f"task:{slug}")
        task = _shell(title, (x + cw, 4 - th // 2), (tw, th), (0, th // 2), _SIMPLE_LOOKS[n % len(_SIMPLE_LOOKS)])
        task.update(kind="task", session=f"task:{slug}")
        rooms += [hall, task]
        x += cw + tw
    built = {"schema_version": 1, "name": "atelier", "tiling": (load_layout() or {}).get("tiling"), "rooms": rooms}
    return forge.extend(built)


class AtelierRooms(SessionRooms):
    """The Dungeon's room model in vault mode: no stored sessions or built rooms, the Atelier and the active tasks."""

    def __init__(self, vault: Path | str | None = None) -> None:
        super().__init__(None)
        self._atelier = layout()
        self._vault, self._watcher, self._next = vault, None, 0.0

    def layout(self, now: float) -> dict:
        if self._vault is not None and now >= self._next:
            from vault import forum, watch

            self._next = now + watch.EVERY_S
            self._watcher = self._watcher or watch.Watcher(self._vault)
            if self._watcher.poll():
                self._atelier = layout([(t.title[:24], t.path.stem) for t in forum.active(self._vault)])
        return self._atelier


def install(app) -> bool:
    """Before the Dungeon is built: the Atelier-only room model when the vault is on, with its map's corridor rules."""
    root = tiers.vault_root(getattr(app, "config", None))
    if root is None:
        return False
    rp.configure(map_file.load(root))
    app._session_rooms = AtelierRooms(root)
    return True


def open_chat(app) -> bool:
    """The Dungeon tab (the Atelier alone) and the chat dock on the Atelier, on Claude, in ``tiers.atelier_dir``.
    Starts nothing."""
    config = getattr(app, "config", None)
    root, folder = tiers.vault_root(config), tiers.atelier_dir(config)
    if root is None:
        return False
    app.dungeon.show_center("dungeon")
    app._show_chat(topic_id=tiers.ATELIER)
    pane = getattr(getattr(app, "_chat_window", None), "_room", None)
    if pane is None:
        return False
    room = pane._room()
    from vault import layout

    ours = {Path(p).resolve() for p in (root, layout.brain_from(config)) if p is not None}
    if room is not None and (not room.working_dir or Path(room.working_dir) in ours - {folder.resolve()}):
        pane.pick_folder(ask=lambda: str(folder))
    pane.pick_target("claude")
    return True
