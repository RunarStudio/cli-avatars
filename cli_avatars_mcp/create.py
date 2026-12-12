"""MCP-CREATE.1: create a room or a character with the app's own functions and limits. No MCP SDK, no Tk.

``room_create`` builds a room in the app's room file (``ui/session_rooms.json``) through ``SessionRooms.add_room``, the
model the Dungeon and the phone share, then asks a running app to re-read it (``rooms_reload``). With ``vault.root``
set the floor is the Atelier and the active tasks, so it points at ``room_new``. ``character_create`` is the
``AVATAR add`` order (5 an hour, undo archives) plus the role and, for a drawn sheet, the sheet ``avatar_validate`` passed.
"""

from __future__ import annotations

from pathlib import Path

from cli_avatars_mcp import admin, avatars
from events import EventRejected, app_data_dir, default_port
from vault import layout
from vault import store as files

VAULT_ON = "The vault is on: its floor is the Atelier and one room per active task; use room_new."
MAX_ROLE = 40


def room_create(name: str, size: str, skin: str, at: str = "Apothecary", point: str = "", topic: str = "", *,
                config_path=None, directory=None, ask=None) -> dict:
    """A room off ``point`` (side + tile, as ``e4``) of room ``at``; refused with the sizes, skins and free points."""
    from cli_avatars.app import session_rooms as sr
    from cli_avatars.app.custom_rooms import SIZE_TILES
    from cli_avatars.app.room_skins import SKINS

    if layout.root_from(admin._config(config_path)) is not None:
        return {"created": False, "why": VAULT_ON}
    directory = Path(directory or app_data_dir())
    model = sr.SessionRooms(directory / "ui" / "session_rooms.json")
    why = model.add_room(name, topic, size, skin, at, point)
    if why:
        return {"created": False, "why": why, "sizes": list(SIZE_TILES), "skins": sorted(SKINS),
                "points": model.points()}
    if ask is None:
        from emit_app import ask
    reply = ask(directory, default_port(), "rooms_reload")
    room = model.rooms[-1]
    return {"created": True, "room": room.rid, "name": room.name,
            "app": "shown now" if reply and reply.get("ok") else "shown at the app's next start"}


def character_create(name: str, role: str, skin: str | None = None, sheet: str | None = None,
                     frame_w: int | None = None, frame_h: int | None = None, project: str | None = None, *,
                     config_path=None, directory=None) -> dict:
    """A people card through ``AVATAR add`` with its role; a built-in ``skin`` or a ``sheet`` that passes validation."""
    from bots.roster import DEFAULT_SKIN, SKINS
    from vault import orders

    if (skin is None) == (sheet is None) or (skin is not None and skin not in SKINS):
        raise EventRejected("schema")
    if not isinstance(role, str) or not role.strip() or len(role) > MAX_ROLE or not role.isprintable():
        raise EventRejected("schema")
    extra = {"role": role.strip()}
    if sheet is not None:
        if frame_w is None:
            raise EventRejected("schema")
        check = avatars.validate(sheet, frame_w, frame_h, config_path=config_path)
        if not check["ok"]:
            return {"created": False, "why": "the sheet fails avatar_validate", "missing": check["missing"],
                    "problems": check["problems"]}
        extra.update(sheet=sheet, frame=f"{check['cell'][0]}x{check['cell'][1]}")
        if check["root"] != "vault":
            extra["sheet_root"] = check["root"]
    order = admin.avatar_add(name, skin or DEFAULT_SKIN, project, config_path=config_path)
    if not order["applied"]:
        return {"created": False, "why": order["line"]}
    root = admin._root(admin._config(config_path))
    wrote = orders._state(root)["undo"][-1]
    for rel in wrote:
        note, stamp = files.read(root / rel)
        note.meta.update(extra)
        files.write(root / rel, note, stamp)
    return {"created": True, "cards": wrote, "skin": skin or DEFAULT_SKIN, **extra}
