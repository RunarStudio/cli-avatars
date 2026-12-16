"""RESOURCE-SAFETY: the RAM watchdog. Every few seconds it measures the app and the CLIs it started, puts the count
and the RAM on the tray icon, and over the limit warns once and closes CLIs that printed nothing for a while.

A working CLI (output within ``idle_close_min``) is never closed. Queued runs hold no memory and are left alone.
"""

from __future__ import annotations

import logging

from cli_avatars.app import resources
from cli_avatars.desktop import tray

EVERY_MS = 5000
HIDDEN_EVERY_MS = 15000

_log = logging.getLogger("cli_avatars.ram_watch")


def install(app) -> None:
    """Apply the CLI cap from Settings and start the loop."""
    _tools().set_cap(resources.resource_settings(getattr(app, "config", {})).max_clis)
    app.root.after(EVERY_MS, lambda: tick(app))


def tick(app) -> None:
    try:
        check(app)
    except Exception:
        _log.exception("ram watch failed")
    hidden = bool(getattr(getattr(app, "scanner", None), "hidden", False))
    app.root.after(HIDDEN_EVERY_MS if hidden else EVERY_MS, lambda: tick(app))


def check(app, rows=None, app_mb=None, tree_mb=None, total_mb=None, stop=None, log=None) -> list:
    """One pass; returns the runs it closed. The arguments stand in for the runner and psutil in tests."""
    settings = resources.resource_settings(getattr(app, "config", {}))
    rows = _tools().runs() if rows is None else rows
    use = resources.usage(rows, _self_mb() if app_mb is None else app_mb, tree_mb or _tree_mb)
    tray.show_status(app, resources.status_line(use), use.running)
    limit = resources.limit_mb(settings, _total_mb() if total_mb is None else total_mb)
    if use.total_mb < limit:
        app._ram_over = False
        return []
    closed = [r for r in resources.to_close(rows, settings.idle_close_min * 60)
              if (stop or _tools().stop_room)(r.room_id, r.cli)]
    if closed or not getattr(app, "_ram_over", False):
        text = resources.warn_text(use, limit, closed)
        (log or _app_log)(text)
        try:
            app._tray.notify(text, "CLI Avatars")
        except Exception:
            pass
    app._ram_over = True
    return closed


def _tools():
    """The room chat's runner tools: run rows, the cap, stop one room's run. They start nothing."""
    from chat_window import room_tools

    return room_tools()


def _app_log(text: str) -> None:
    from cli_avatars.app import ops
    from events import app_data_dir

    ops.log_line(app_data_dir(), "ram: " + text)


def _self_mb() -> float:
    import psutil

    return psutil.Process().memory_info().rss / 2**20


def _tree_mb(pid: int) -> float | None:
    """RSS of a CLI and every process under it, in MB; ``None`` once it is gone."""
    import psutil

    try:
        top = psutil.Process(pid)
        procs = [top] + top.children(recursive=True)
    except (psutil.NoSuchProcess, psutil.AccessDenied):
        return None
    total = 0
    for proc in procs:
        try:
            total += proc.memory_info().rss
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return total / 2**20


def _total_mb() -> float:
    import psutil

    return psutil.virtual_memory().total / 2**20
