"""MVP.5: MCP verbs on the single window's vault tasks, for the session that calls them. No MCP SDK, no Tk.

The vault is the app's: ``vault.root``, else ``<data_dir>/vault``. A task is its vault path as the tasks column lists
it (``1-Projects/faro/tasks/pulir-lente.md``); the session is the caller's own id (Wake's handover names it).
``task_take`` sets ``status: doing`` and ``taken_by: <cli>:<session[:8]>`` (the room's badge moves to «A medias»);
``task_hand_over`` logs a «novedades» entry in the task's exchange and passes the task to another session or back to
you («Te toca»); ``task_finish`` marks ``status: done`` only with the closing checklist all ticked.
T2767: ``task_ask`` logs a question and gives you the turn while the session keeps the task; ``task_answer`` is your
reply from the panel since the session's last question or hand-over (the server's ``task_wait`` polls it);
``task_archive`` archives the task when you ask for it (``vault.task_state``, the panel's Archivar). Links go to
``vault.task_links``, the file Wake reads, so the app sees them and redraws. A task held by another session is
refused with why; a bad or climbing path is ``schema``, an unlisted one ``missing``. Output is redacted, vault paths
only.
"""

from __future__ import annotations

import time
from pathlib import Path, PurePosixPath

from cli_avatars.app import mvp_tasks, wake_wire
from events import EventRejected, app_data_dir
from vault import exchange, room_read, store, task_links, task_note, task_state
from webui.chat_page import safe

from cli_avatars_mcp.admin import _config

TEXT_LIMIT = 4000
USER = mvp_tasks._DANIEL  # the turn that puts a task in «Te toca»
TURN = mvp_tasks.TITLES
ASK = "Pregunta"


def task_take(session: str, task: str, cli: str = "claude", *, root=None, config_path=None) -> dict:
    """Take ``task`` for this session: doing, taken by it, linked; refused when another session holds it."""
    root, room = _task(root, config_path, task)
    session, cli = _session(session), _cli(cli)
    held = _held(room, session)
    if held:
        return {"ok": False, "task": room.rel, "why": held}
    me = _who(cli, session)
    room = _set(root, room, status="doing", taken_by=me,
                turn=cli if room.turn.casefold() == USER else room.turn or None)
    task_links.put(root, room.rel, cli, session, time.time())
    return safe({"ok": True, "task": room.rel, "title": room.title, "turn": _turn(room), "taken_by": me})


def task_next(session: str, *, root=None, config_path=None) -> dict:
    """The first free «A medias», «Esperando», then Backlog task; «Te toca» waits for the user."""
    session = _session(session)
    groups = mvp_tasks.classify(mvp_tasks.load_tasks(_root(root, config_path)))
    for key in ("a_medias", "esperando", mvp_tasks.BACKLOG):
        for room in groups[key]:
            if not room.error and not _held(room, session):
                return safe({"task": room.rel, "title": room.title, "turn": TURN[key], "next": room.next,
                             "taken_by": room.taken_by})
    return {"task": None, "why": "No open task is free."}


def task_link_session(session: str, task: str, cli: str = "claude", *, root=None, config_path=None) -> dict:
    """Link this session to ``task`` for ``cli``: Wake resumes it and ``tasks_mine`` lists it."""
    root, room = _task(root, config_path, task)
    session, cli = _session(session), _cli(cli)
    task_links.put(root, room.rel, cli, session, time.time())
    return safe({"ok": True, "task": room.rel, "title": room.title, "cli": cli})


def task_hand_over(session: str, task: str, text: str, to_session: str | None = None, cli: str = "claude", *,
                   root=None, config_path=None) -> dict:
    """Log ``text`` as a «novedades» entry, then pass the task to ``to_session`` or back to the user."""
    root, room = _task(root, config_path, task)
    session, cli = _session(session), _cli(cli)
    if not isinstance(text, str) or not text.strip() or len(text) > TEXT_LIMIT:
        raise EventRejected("schema")
    to = _session(to_session) if to_session is not None else None
    held = _held(room, session)
    if held:
        return {"ok": False, "task": room.rel, "why": held}
    me = _who(cli, session)
    head = f"Handover · {me}" + (f" → {_who(cli, to)}" if to else " → you")
    exchange.add(task_note.room_dir(task_note.note_path(root, room.rel)), "novedades", f"{head}\n\n{text.strip()}")
    task_links.drop(root, room.rel, session=session)
    if to:
        room = _set(root, room, taken_by=_who(cli, to))
        task_links.put(root, room.rel, cli, to, time.time())
    else:
        room = _set(root, room, taken_by=None, turn=USER)
    return safe({"ok": True, "task": room.rel, "turn": _turn(room), "taken_by": room.taken_by})


def task_finish(session: str, task: str, *, root=None, config_path=None) -> dict:
    """Mark ``task`` done when its closing checklist is all ticked; else say which items are open."""
    root, room = _task(root, config_path, task)
    session = _session(session)
    held = _held(room, session)
    if held:
        return {"ok": False, "task": room.rel, "why": held}
    text, _stamp = task_note.load(task_note.note_path(root, room.rel))
    left = [label for done, label in task_note.checklist(text) if not done]
    if left:
        return safe({"ok": False, "task": room.rel, "open": left,
                     "why": f"The closing checklist has {len(left)} open item(s): tick them or hand the task over."})
    room = _set(root, room, status="done", taken_by=None)
    task_links.drop(root, room.rel)
    return safe({"ok": True, "task": room.rel, "status": room.status})


def task_ask(session: str, task: str, question: str, cli: str = "claude", *, root=None, config_path=None) -> dict:
    """Log ``question`` in the task's exchange and give the user the turn («Te toca»); the session keeps the task."""
    root, room = _task(root, config_path, task)
    session, cli = _session(session), _cli(cli)
    if not isinstance(question, str) or not question.strip() or len(question) > TEXT_LIMIT:
        raise EventRejected("schema")
    held = _held(room, session)
    if held:
        return {"ok": False, "task": room.rel, "why": held}
    exchange.add(task_note.room_dir(task_note.note_path(root, room.rel)), "novedades",
                 f"{ASK} · {_who(cli, session)}\n\n{question.strip()}")
    room = _set(root, room, turn=USER)
    task_links.put(root, room.rel, cli, session, time.time())
    return safe({"ok": True, "task": room.rel, "turn": _turn(room),
                 "next": "Call task_wait for the answer the user writes in the task panel."})


def task_answer(session: str, task: str, cli: str = "claude", *, root=None, config_path=None) -> dict:
    """The user's «puntos» entries after this session's last question or hand-over; ``answer`` None while none."""
    root, room = _task(root, config_path, task)
    me = _who(_cli(cli), _session(session))
    rows = exchange.entries(task_note.room_dir(task_note.note_path(root, room.rel)), 99)
    mine = [i for i, row in enumerate(rows) if row["kind"] == "novedades" and me in row["text"].partition("\n")[0]]
    after = [row["text"] for row in rows[mine[-1] + 1:] if row["kind"] == "puntos"] if mine else []
    return safe({"task": room.rel, "answer": "\n\n".join(after) or None, "turn": _turn(room)})


def task_archive(session: str, task: str, cli: str = "claude", *, root=None, config_path=None) -> dict:
    """Archive ``task`` (the user asked for it): it leaves the lists and the map; the panel's Archivar does the same."""
    root, room = _task(root, config_path, task)
    session, cli = _session(session), _cli(cli)
    held = _held(room, session)
    if held:
        return {"ok": False, "task": room.rel, "why": held}
    try:
        task_state.archive(root, room.rel, _who(cli, session), room.title)
    except store.Changed:
        raise EventRejected("io") from None
    room = room_read.room(root, room.rel, chat=0) or room
    return safe({"ok": True, "task": room.rel, "status": room.status})


def tasks_mine(session: str, *, root=None, config_path=None) -> dict:
    """The tasks linked to this session, newest first; ``stale`` when past the resume window or the task is gone."""
    session = _session(session)
    root = _root(root, config_path)
    window, now, out = wake_wire.window_s(_config(config_path)), time.time(), []
    for link in task_links.mine(root, session):
        room = room_read.room(root, link["rel"], chat=0)
        row = {"task": link["rel"], "cli": link["cli"], "title": room.title if room else "",
               "last_active": time.strftime("%Y-%m-%d %H:%M", time.localtime(link["at"])),
               "state": "active" if room and now - link["at"] < window else "stale"}
        if room is None:
            row["why"] = "the task is gone from the vault"
        else:
            row["turn"] = _turn(room)
        out.append(row)
    return safe({"tasks": out})


def _root(root, config_path) -> Path:
    if root is None:
        from vault.layout import root_from

        root = root_from(_config(config_path)) or Path(app_data_dir()) / "vault"
    if not Path(root).is_dir():
        raise EventRejected("missing")
    return Path(root)


def _task(root, config_path, rel: object) -> tuple[Path, room_read.Room]:
    root = _root(root, config_path)
    if not isinstance(rel, str) or not rel or len(rel) > 400 or "\\" in rel or ":" in rel or rel.startswith("~") \
            or not rel.isprintable():
        raise EventRejected("schema")
    pure = PurePosixPath(rel)
    if pure.is_absolute() or ".." in pure.parts:
        raise EventRejected("schema")
    room = room_read.room(root, rel, chat=0)
    if room is None or room.error:
        raise EventRejected("missing")
    return root, room


def _session(session: object) -> str:
    if not isinstance(session, str) or not task_links.SESSION.match(session):
        raise EventRejected("schema")
    return session


def _cli(cli: object) -> str:
    if cli not in task_links.CLIS:
        raise EventRejected("schema")
    return cli


def _who(cli: str, session: str) -> str:
    return f"{cli}:{session[:8]}"


def _held(room: room_read.Room, session: str) -> str:
    """Why this session may not act on ``room``: another session holds it; ``""`` when free or its own."""
    taken = room.taken_by.strip()
    if not taken or taken.rpartition(":")[2] == session[:8]:
        return ""
    return f"Taken by {taken}: hand it over from that session first."


def _turn(room: room_read.Room) -> str:
    return TURN.get(mvp_tasks.bucket(room), "Closed")


def _set(root: Path, room: room_read.Room, **changes) -> room_read.Room:
    """Frontmatter keys set (``None`` removes one); the body kept (``vault.task_state``)."""
    try:
        task_state.set_meta(root, room.rel, room.title, **changes)
    except store.Changed:
        raise EventRejected("io") from None
    return room_read.room(root, room.rel, chat=0) or room
