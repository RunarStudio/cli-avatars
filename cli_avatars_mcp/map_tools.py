"""MCP map tools (DUNGEON-MAP.5): read and rearrange the vault's Dungeon map through ``map_edit``. No MCP SDK, no Tk.

A write that applies asks a running app to lay its map again (``rooms_reload``); the app also sees the file change at
its next vault poll. A refusal writes nothing and asks nothing.
"""

from __future__ import annotations

from pathlib import Path

from cli_avatars.app import map_edit
from cli_avatars_mcp import admin
from events import app_data_dir, default_port
from vault import layout

VAULT_OFF = "The vault is off (vault.root unset): the map with project and task rooms needs it."
MAX_MOVES = 100


def map_read(*, config_path=None, directory=None) -> dict:
    """Every room by id with its kind, size, position, parent and doors, and the corridor rules."""
    root = _root(config_path)
    return {"ok": True, **map_edit.read(root)} if root else {"ok": False, "why": VAULT_OFF}


def room_move(room: str, position: list[int], *, config_path=None, directory=None, ask=None) -> dict:
    """``room`` to ``position`` ([u, v], its top-left tile); a project takes its tasks along."""
    return _write(config_path, directory, ask, lambda root: map_edit.move(root, room, position))


def room_resize(room: str, size: str, *, config_path=None, directory=None, ask=None) -> dict:
    """``room`` to ``size``: S, M or L for a task, XL for a project."""
    return _write(config_path, directory, ask, lambda root: map_edit.resize(root, room, size))


def map_reorganize(moves: list[dict] | None = None, clear: bool = False, *, config_path=None, directory=None,
                   ask=None) -> dict:
    """Clear every hand position and size (``clear``) and/or apply ``moves`` in one call, all or nothing."""
    if isinstance(moves, list) and len(moves) > MAX_MOVES:
        return {"ok": False, "why": f"at most {MAX_MOVES} moves a call"}
    return _write(config_path, directory, ask, lambda root: map_edit.reorganize(root, moves, clear))


def rooms_reload(*, config_path=None, directory=None, ask=None) -> dict:
    """Ask the running app to read the map file and the tasks again and lay its map from them now."""
    reply = _ask(directory, ask)
    if reply and reply.get("ok"):
        return {"ok": True, "app": "shown now"}
    return {"ok": False, "why": (reply or {}).get("why") or "The app is not running: it reads the map at its start."}


def _write(config_path, directory, ask, change) -> dict:
    root = _root(config_path)
    if root is None:
        return {"ok": False, "why": VAULT_OFF}
    out = change(root)
    if out["ok"]:
        reply = _ask(directory, ask)
        out["app"] = "shown now" if reply and reply.get("ok") else "shown at the app's next start"
    return out


def _ask(directory, ask) -> dict | None:
    if ask is None:
        from emit_app import ask
    return ask(Path(directory or app_data_dir()), default_port(), "rooms_reload")


def _root(config_path) -> Path | None:
    root = layout.root_from(admin._config(config_path))
    return root if root is not None and layout.is_vault(root) else None
