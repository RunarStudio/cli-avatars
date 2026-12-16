"""CHAT-MOBILE.7: the phone's own task chat page, behind ``chat.bubbles`` (off: both routes 404, as on dev).

``/chat?room=<room>`` is ``static/chat.html``; ``/api/taskchat/<room>`` (read) is the chat as ``ChatViewModel``
events (the desktop bubbles' own reader, ``store_for``), the room's card header, whether a reply is running (its
bubble then ``streaming``), the «using» event of the last phone send and, with writes on, the CSRF value. Live: the
page refetches on the SSE ``change`` event. Send is ``POST /api/chat/<room>`` (``writes.Actions.send``), where
``carry``, ``started`` and ``finished`` add the desktop Enter's context steps while ``chat.index`` is on. Every text
is redacted and its absolute paths hashed; the page sets it only as text.
"""

from __future__ import annotations

import re
import sqlite3
import time

import sandbox
from chat_context import digest, rooms
from chat_context.store import CLIS, NAMES, ChatStore
from chat_context.view_model import ChatViewModel
from events import EventRejected
from redaction import redact
from registry import task_chats
from registry.policy import scrub_paths
from topics import valid_topic_id
from webui import auth

PATH = re.compile(r"^/api/taskchat/([^/]{1,80})$")
COLORS = {"claude": "#e07a4a", "grok": "#7aa7e0", "cursor": "#c8d0e8"}
DEFAULT_TAIL, MAX_TAIL = 40, 400
_TEXT = ("text", "who", "note", "name", "clock", "source", "label", "line")


def _config() -> dict:
    from cli_avatars.paths import config_path
    from rooms import load_config

    return load_config(config_path())


def enabled(config: object = None) -> bool:
    chat = (_config() if config is None else config).get("chat")
    return isinstance(chat, dict) and chat.get("bubbles") is True


def store_for(directory, config: object, room: str) -> ChatStore:
    """A vault task room's chat.md, the Atelier's journal of the day, else the room's channel log."""
    from cli_avatars.app import tiers
    from vault import layout, room_folder

    root = tiers.vault_root(config)
    if root is not None and room == tiers.ATELIER:
        return ChatStore.md(layout.journal(root, time.strftime("%Y-%m-%d")))
    note = room_folder.find(root, room[len("task:"):]) if root is not None and room.startswith("task:") else None
    return ChatStore.md(room_folder.chat(note)) if note is not None else ChatStore.channel(directory, room)


def safe(value):
    """Every string redacted, absolute and home paths hashed; the shape kept."""
    if isinstance(value, str):
        return scrub_paths(redact(value))
    if isinstance(value, list):
        return [safe(v) for v in value]
    if isinstance(value, dict):
        return {k: safe(v) if isinstance(v, (str, list, dict)) else v for k, v in value.items()}
    return value


def page(handler) -> None:
    """``GET /chat``: the page itself; it holds no data."""
    if not enabled():
        return handler._error(404)
    from webui.server import STATIC

    handler._send(200, (STATIC / "chat.html").read_bytes(), "text/html; charset=utf-8")


def read(handler, room: str, query) -> None:
    """``GET /api/taskchat/<room>?tail=``: the newest ``tail`` events, oldest first."""
    config = _config()
    if not enabled(config):
        return handler._error(404)
    if not valid_topic_id(room):
        return handler._error(404)
    directory, actions = handler.server.directory, handler.server.actions
    raw = (query.get("tail") or [str(DEFAULT_TAIL)])[0]
    tail = min(int(raw), MAX_TAIL) if raw.isdigit() and int(raw) > 0 else DEFAULT_TAIL
    vm = ChatViewModel(NAMES, COLORS)
    try:
        events = [e for chunk in vm.history(store_for(directory, config, room).read()) for e in chunk]
        head = rooms.card_head(directory, config, room)
    except (EventRejected, OSError, ValueError):
        return handler._error(404)
    lane = getattr(actions, "chat", {}).get(room, {})
    running = room in getattr(actions, "running", ())
    if running:
        last = events[-1] if events else None
        if last is not None and last.get("role") == "cli" and last["parts"] and last["parts"][-1]["kind"] not in (
                "ok", "error"):
            last["streaming"] = True
        else:
            events.append(vm.begin(lane.get("cli") if lane.get("cli") in CLIS else "claude"))
    body = {"room": room, "head": head, "events": events[-tail:], "more": len(events) > tail, "running": running,
            "using": lane.get("using") if rooms.enabled(config) else None, "writes": handler.server.writes()}
    if body["writes"]:
        body["csrf"] = auth.csrf_value(auth.load_token(directory))
    handler._json(safe(body))


def carry(directory, config: object, request, prompt: str) -> dict | None:
    """``chat.index`` on in a task room: the retriever's block (the session's delta) replaces the pack, as on Enter."""
    if not rooms.enabled(config):
        return None
    sid = request.session_id or request.new_session_id
    try:
        found = rooms.build(directory, config, request.room_id, prompt, f"{request.cli}|{sid}" if sid else None)
    except (sqlite3.Error, OSError, ValueError, EventRejected):
        return None
    if found is None:
        return None
    footer = task_chats.FOOTER if task_chats.FOOTER in request.preamble else ""
    request.preamble = sandbox.line(directory, request.room_id) + found["text"] + "\n" + footer + digest.RULE
    return found


def started(actions, room: str, cli: str, found: dict | None) -> None:
    """The CLI started: its lane for the streaming bubble; what it carried joins the sent set and the «using» line."""
    lane = actions.chat.setdefault(room, {})
    lane["cli"] = cli
    if found is None:
        return
    try:
        rooms.mark(found)
    except OSError:
        pass
    lane["using"] = ChatViewModel(NAMES, COLORS).using(found)


def finished(directory, config: object, room: str, cli: str, found: dict | None, texts: list[str],
             outcome: str) -> None:
    """The turn ended: the sent set under the session id the CLI reported, and the turn's ``TASK digest:`` line."""
    if found is None:
        return
    from cli_avatars.app import task_sessions

    try:
        sid = task_sessions.session(directory, room, cli)
        key = f"{cli}|{sid}"
        if sid and (found["session"] is None or found["session"].id != f"{found['room']}|{key}"):
            rooms.mark(found, key)
        rooms.digest(directory, config, room, texts, outcome)
    except (sqlite3.Error, OSError, ValueError, EventRejected):
        return
