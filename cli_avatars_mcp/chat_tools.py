"""CHAT-MCP.8: a task room's context and its resources/ for any MCP client, through the chat redesign's own code. No
MCP SDK, no Tk.

``room_context`` is the pack a message would carry (``chat_context.rooms.preview``: task header, last digest, ranked
items within the budget), behind ``chat.index``; it has no session, so the per-session sent set is never read or
written. ``resource_add`` is the desktop drop (#65) behind its own flag (``chat_context.attach.enabled``): the bytes
go through ``attach.attach`` (name, type, size cap, links, hash dedupe) into that room's ``resources/`` and are
indexed at once (``rooms.add``). The payload is text or base64, never a path, so no other file on the PC is read.
Every string returned is redacted with absolute paths hashed; text is data, never run.
"""

from __future__ import annotations

import base64
import binascii
import sqlite3
import tempfile
from pathlib import Path

from chat_context import attach, rooms
from events import EventRejected, app_data_dir
from webui.chat_page import safe

from cli_avatars_mcp.admin import _config

ROOM_LIMIT = 120
QUERY_LIMIT = 4000
ITEM_KEYS = ("path", "kind", "score", "chars", "terms")


def _room(room: object) -> str:
    if not isinstance(room, str) or not room.strip() or len(room) > ROOM_LIMIT or not room.isprintable():
        raise EventRejected("schema")
    return room


def room_context(room: str, query: str = "", *, config_path=None, directory=None) -> dict:
    """What a message ``query`` in ``room`` would carry: ``text``, ``fixed``, ``items``, ``chars``, ``budget``."""
    room = _room(room)
    if not isinstance(query, str) or len(query) > QUERY_LIMIT:
        raise EventRejected("schema")
    config = _config(config_path)
    if not rooms.enabled(config):
        raise EventRejected("off")
    try:
        found = rooms.preview(directory or app_data_dir(), config, room, query)
    except (sqlite3.Error, ValueError):
        found = None
    if found is None:
        raise EventRejected("missing")
    return safe({"room": room, "text": found["text"], "fixed": found["fixed"],
                 "items": [{k: item[k] for k in ITEM_KEYS} for item in found["items"]],
                 "chars": found["chars"], "budget": found["budget"], "dropped": found["dropped"],
                 "terms": found["terms"], "fts": found["fts"]})


def resource_add(room: str, name: str, text: str | None = None, data: str | None = None, *,
                 config_path=None, directory=None) -> dict:
    """``text`` (UTF-8) or ``data`` (base64) saved as ``resources/<name>`` of ``room``; the file kept and its chunks."""
    room = _room(room)
    if (text is None) == (data is None):
        raise EventRejected("schema")
    try:
        payload = text.encode("utf-8") if text is not None else base64.b64decode(data, validate=True)
    except (AttributeError, TypeError, ValueError, binascii.Error):
        raise EventRejected("schema") from None
    config = _config(config_path)
    if not attach.enabled(config):
        raise EventRejected("off")
    directory = directory or app_data_dir()
    try:
        attach.safe_name(name)
        places = rooms.folder(directory, config, room)
        if places is None:
            raise EventRejected("missing")
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp) / "payload"
            source.write_bytes(payload)
            found = attach.attach(source, places[1], name=name, limit=attach.limit(config))
    except attach.Rejected as why:
        raise EventRejected(why.reason) from None
    except ValueError:
        raise EventRejected("missing") from None
    try:
        indexed = rooms.add(directory, config, room, found.rel)
    except (sqlite3.Error, ValueError):
        indexed = 0
    return {"name": found.name, "path": found.rel, "size": found.size, "sha256": found.sha256, "new": found.new,
            "indexed": indexed}
