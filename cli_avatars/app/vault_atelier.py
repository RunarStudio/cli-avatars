"""VAULT.1: with ``vault.root`` set the Dungeon opens with one room, the Atelier, and its orchestrator chat. No Tk.

The Atelier is the topic ``atelier``: Claude is its participant and its folder is ``brain.root``, else the vault. The floor shows only the
Atelier (``AtelierRooms``); nothing is saved for it. Opening the chat starts no CLI: Send or Enter does.
"""

from __future__ import annotations

from pathlib import Path

from cli_avatars.app import tiers
from cli_avatars.app.atelier_stamp import structure
from cli_avatars.app.dungeon_rooms import load_layout
from cli_avatars.app.session_rooms import SessionRooms

NAME = "Atelier"
SIZE = (12, 9)


def layout() -> dict:
    """One room, the Atelier, dressed as ATELIER.1's backroom; it is the orchestrator's room (``throne``)."""
    w, h = SIZE
    room = {"name": NAME, "origin": [0, 0], "size": [w, h], "floor": 0, "structure": structure(w, h),
            "atelier": True, "prop_slots": {"bench": [7.3, 1]}, "kind": "main", "cli": "claude",
            "session": tiers.ATELIER}
    return {"schema_version": 1, "name": "atelier", "tiling": (load_layout() or {}).get("tiling"), "rooms": [room]}


class AtelierRooms(SessionRooms):
    """The Dungeon's room model in vault mode: no stored sessions or built rooms, the Atelier only."""

    def __init__(self) -> None:
        super().__init__(None)
        self._atelier = layout()

    def layout(self, now: float) -> dict:
        return self._atelier


def install(app) -> bool:
    """Before the Dungeon is built: the Atelier-only room model when the vault is on."""
    if tiers.vault_root(getattr(app, "config", None)) is None:
        return False
    app._session_rooms = AtelierRooms()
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
