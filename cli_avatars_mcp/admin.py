"""MCP-ADMIN.1: the app's day-to-day admin for any MCP client, through the app's own functions. No MCP SDK, no Tk.

Tasks go through ``Registry`` on the vault board as the user's own moves (``done`` stays the user's click; close
archives). Rooms and avatars are the Atelier orchestrator's orders (``vault.orders``): 5 an hour, undo moves to
``4-Archive``, nothing is deleted. Settings are an allow-list of config.json keys checked with the app's validators.
Jobs run on the app's clock (keeper PC only); the boot check runs the app's own no-window checks here (MCP starts
no process); status asks the running app on its loopback control channel. Paths stay inside ``vault.root``; text is data, never run.
"""

from __future__ import annotations

import json
import re
import time
from pathlib import Path

from board.model import COLUMNS, PERSON
from events import EventRejected, app_data_dir, default_port
from vault import layout, memjob
from vault import log as vlog

from cli_avatars_mcp.tasks import _capped

MOVES = tuple(c for c in COLUMNS if c != "done")
JOBS = ("memory", "morning", "weekly", "archive")
LOG_ROWS = 500
_MONTH = re.compile(r"^\d{4}-\d{2}$")


def _interval(value: object) -> bool:
    return isinstance(value, str) and memjob.valid(value)


def _days(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= 3650


def _brain(value: object) -> bool:
    """An existing folder that is not a drive root, the home folder or the folder of every home (as the runner)."""
    path = layout.brain_from({"brain": {"root": value}}) if isinstance(value, str) else None
    if path is None or not path.is_dir():
        return False
    real, home = path.resolve(), Path.home().resolve()
    return real.parent != real and real not in (home, home.parent)


def _commands(value: object) -> bool:
    return layout.commands_from({"brain": {"commands": value}}) is not None


# config.json key -> its check; ``None`` as a value removes the key (back to the default)
SETTINGS = {
    "brain.root": _brain,
    "brain.commands": _commands,
    "vault.grok": lambda value: isinstance(value, bool),
    "memory.job.every": _interval,
    "memory.job.keeper": lambda value: isinstance(value, bool),
    "rituals.morning": _interval,
    "rituals.weekly": _interval,
    "rituals.archive": _interval,
    "rituals.archive_days": _days,
    "log.keep_days": _days,
}


def _config(config_path: Path | str | None) -> dict:
    from cli_avatars.paths import CONFIG_PATH

    try:
        data = json.loads(Path(config_path or CONFIG_PATH).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _root(config: dict) -> Path:
    root = layout.root_from(config)
    if root is None or not layout.is_vault(root):
        raise EventRejected("missing")
    return root


def _registry(config_path, directory):
    from registry.facade import Registry, use_vault

    use_vault(_root(_config(config_path)))
    return Registry(directory)


def _stamp(value: object) -> str | None:
    return time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(value)) if isinstance(value, (int, float)) else None


def task_create(project: str, title: str, body: str = "", tags: list[str] | None = None, *,
                config_path=None, directory=None) -> dict:
    """A todo card: one note ``1-Projects/<project>/tasks/<slug>.md``."""
    _capped(project=project, title=title, body=body, tags=tags)
    return _registry(config_path, directory).task_create(project, title, body, labels=tags)


def task_move(card_id: str, column: str, *, config_path=None, directory=None) -> dict:
    """Move a card to todo, doing, review or blocked; never done."""
    if column not in MOVES:
        raise EventRejected("schema")
    return _registry(config_path, directory).task_move(card_id, column)


def task_comment(card_id: str, text: str, *, config_path=None, directory=None) -> dict:
    """One comment on the card's thread (``<slug>.chat.md``)."""
    _capped(card_id=card_id, text=text)
    return _registry(config_path, directory).task_comment(card_id, text)


def task_close(card_id: str, *, config_path=None, directory=None) -> dict:
    """Archive the card (label ``archived``); the note stays."""
    return _registry(config_path, directory).task_archive(card_id)


def task_update(card_id: str, status: str | None = None, title: str | None = None, note: str | None = None,
                activity: str | None = None, *, config_path=None, directory=None) -> dict:
    """One task by the id copied from the Kanban, as the user: status (never done), title, a kept note, and the
    activity line its room shows on the map. The board is the vault's when ``vault.root`` is set, else the app's."""
    from registry.facade import Registry, use_vault

    _capped(card_id=card_id, status=status, title=title, note=note, activity=activity)
    if (status is not None and status not in MOVES) or (title is not None and not str(title).strip()) or \
            (status, title, note, activity) == (None, None, None, None):
        raise EventRejected("schema")
    root = layout.root_from(_config(config_path))
    use_vault(root if root is not None and layout.is_vault(root) else None)
    registry = Registry(directory)
    if registry.task_get(card_id) is None:
        raise EventRejected("missing")
    if note is not None:
        registry.task_note(card_id, note)
    changes = {k: v for k, v in (("column", status), ("title", title), ("status_note", activity)) if v is not None}
    if not changes:
        return registry.task_get(card_id)
    return registry.change(card_id, lambda card: {**card, **changes}, PERSON)


def room_list(status: str | None = None, tag: str | None = None, *, config_path=None, directory=None) -> list[dict]:
    """The Foro: task threads by last activity; ``room`` is true for the tasks that have a room on the floor."""
    from vault import forum

    root = _root(_config(config_path))
    floor = {row.path for row in forum.active(root)}
    return [{"note": row.path.relative_to(root).as_posix(), "title": row.title, "status": row.status,
             "tags": list(row.tags), "project": row.project, "last": _stamp(row.last), "room": row.path in floor}
            for row in forum.threads(root, status, tag)]


def _order(verb: str, *args: str, config_path) -> dict:
    """One orchestrator order line through the app's own parser and limits."""
    from vault import orders

    for arg in args:
        if not isinstance(arg, str) or not arg.strip() or "|" in arg or len(arg) > 200 or \
                len((arg + "x").splitlines()) != 1:
            raise EventRejected("schema")
    config = _config(config_path)
    _root(config)
    lines = orders.apply_reply(config, [f"{verb} {' | '.join(a.strip() for a in args)}".rstrip()])
    if len(lines) != 1:
        raise EventRejected("schema")
    return {"applied": ": applied (" in lines[0], "line": lines[0]}


def room_new(title: str, project: str = "general", *, config_path=None, directory=None) -> dict:
    """``ROOM new``: an active task note, a room on the floor."""
    return _order("ROOM new", title, project, config_path=config_path)


def room_close(task: str, *, config_path=None, directory=None) -> dict:
    """``ROOM close``: the task note and its chat to ``4-Archive/``."""
    return _order("ROOM close", task, config_path=config_path)


def avatar_add(name: str, skin: str, project: str | None = None, *, config_path=None, directory=None) -> dict:
    """``AVATAR add``: a people card and, with a project, its clone there."""
    return _order("AVATAR add", name, skin, *([project] if project else []), config_path=config_path)


def order_undo(*, config_path=None, directory=None) -> dict:
    """``UNDO``: what the last order wrote, to ``4-Archive/``."""
    return _order("UNDO", config_path=config_path)


def _get(config: dict, key: str) -> object:
    for part in key.split("."):
        config = config.get(part) if isinstance(config, dict) else None
    return config


def _put(config: dict, key: str, value: object) -> dict:
    *parents, last = key.split(".")
    node = config
    for part in parents:
        if not isinstance(node.get(part), dict):
            node[part] = {}
        node = node[part]
    if value is None:
        node.pop(last, None)
    else:
        node[last] = value
    return config


def settings_get(*, config_path=None, directory=None) -> dict:
    """The allow-listed keys, ``vault.root`` (read only) and autostart."""
    from cli_avatars.desktop import autostart

    config = _config(config_path)
    return {"vault.root": _get(config, "vault.root"), **{key: _get(config, key) for key in SETTINGS},
            "autostart": autostart.enabled()}


def settings_set(key: str, value: object, *, config_path=None, directory=None) -> dict:
    """One allow-listed key; ``None`` removes it. config.json is read at start: ``restart`` says so."""
    if key == "autostart":
        from cli_avatars.desktop import autostart

        if not isinstance(value, bool) or not autostart.supported():
            raise EventRejected("schema")
        return {"key": key, "value": autostart.set_enabled(value), "restart": False}
    if key not in SETTINGS or (value is not None and not SETTINGS[key](value)):
        raise EventRejected("schema")
    from cli_avatars.app.config_file import save_config_with
    from cli_avatars.paths import CONFIG_PATH

    if not save_config_with(Path(config_path or CONFIG_PATH), lambda config: _put(config, key, value)):
        raise EventRejected("io")
    return {"key": key, "value": value, "restart": True}


def _clock(config: dict, root: Path):
    from vault import jobs, rituals

    clock = jobs.Clock(root, keep_days=vlog.keep_days(config))
    memjob.register(clock, config, root)
    rituals.register(clock, config, root)
    return clock


def jobs_list(*, config_path=None, directory=None) -> list[dict]:
    """The memory job and the rituals: every, last run, ok; ``keeper`` false means this PC does not run them."""
    config = _config(config_path)
    clock = _clock(config, _root(config))
    state, keeper = clock.state(), memjob.keeper(config, clock.root, clock.pc, claim=False)
    out = []
    for name, (every, _run, _allowed) in clock.jobs.items():
        last = state.get(name) if isinstance(state.get(name), dict) else {}
        out.append({"name": name, "every": memjob.label(every()), "last": _stamp(last.get("last")),
                    "ok": last.get("ok"), "keeper": keeper})
    return out


def job_run(name: str, *, config_path=None, directory=None) -> dict:
    """Run one job now, as the Log tab's Run now; refused off the keeper PC or while a job runs."""
    if name not in JOBS:
        raise EventRejected("schema")
    config = _config(config_path)
    clock = _clock(config, _root(config))
    if not clock.run_now(name):
        raise EventRejected("refused")
    row = dict(clock.state().get(name) or {})
    return {"name": name, **row, "last": _stamp(row.get("last"))}


def log_read(month: str | None = None, limit: int = 50, *, config_path=None, directory=None) -> list[dict]:
    """This PC's vault log lines of one month (``YYYY-MM``, this month by default), newest first."""
    if month is not None and not (isinstance(month, str) and _MONTH.match(month)):
        raise EventRejected("schema")
    if not isinstance(limit, int) or isinstance(limit, bool):
        raise EventRejected("schema")
    rows = vlog.month(_root(_config(config_path)), month)
    return rows[::-1][:max(1, min(limit, LOG_ROWS))]


def bootcheck_run(*, config_path=None, directory=None) -> dict:
    """The boot check rows that need no window, run now with the app's own checks; the last full run from history."""
    from cli_avatars import bootcheck as boot
    from cli_avatars.paths import CONFIG_PATH
    from cli_avatars.tuning import SPRITES_DIR
    from vault import selfcheck

    path, data = Path(config_path or CONFIG_PATH), Path(directory or app_data_dir())
    checks = [boot.Check("assets", lambda: boot.check_assets(SPRITES_DIR)),
              boot.Check("config", lambda: boot.check_config(path)),
              boot.Check("skins_manifest", lambda: boot.check_manifest(SPRITES_DIR)),
              boot.Check("event_bus", boot.check_event_bus),
              boot.Check("hook_port", lambda: boot.check_hook_port(default_port())),
              boot.Check("board_store", lambda: boot.check_board(data)),
              boot.Check("registry_store", lambda: boot.check_registry(data)),
              boot.Check("app_data", lambda: boot.check_app_data(data)),
              boot.Check("sprites_40", lambda: boot.check_sprites_40(SPRITES_DIR)),
              boot.Check("sprites_32", lambda: boot.check_sprites_32(SPRITES_DIR))]
    checks += [boot.Check(name, run) for name, run in selfcheck.checks(_config(path))]
    report = boot.BootRunner(checks).run()
    try:
        last = boot.load_last(data / boot.HISTORY_NAME)
    except OSError:
        last = None
    rows = [{"name": r.name, "status": r.status, "detail": r.detail} for r in report.checks]
    full = None if last is None else {"at": last.timestamp, "ok": last.ok,
                                      "failed": [r.name for r in last.checks if r.status != "ok"]}
    return {"ok": report.ok, "rows": rows, "last_full": full}


def app_status(*, ask=None, directory: Path | None = None, port: int | None = None) -> dict:
    """The running app's own status reply on its loopback control channel; ``running`` false when none answers."""
    if ask is None:
        from emit_app import ask
    reply = ask(directory or app_data_dir(), port or default_port(), "status")
    return {"running": False} if reply is None else reply
