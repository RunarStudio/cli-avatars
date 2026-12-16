"""RESOURCE-SAFETY: the ``resources`` block of config.json, what the app and its CLIs use, and what to close. No Tk."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Sequence

NAMES = {"claude": "Claude", "grok": "Grok", "cursor": "Cursor"}


@dataclass(frozen=True)
class ResourceSettings:
    """``max_clis`` at once; ``ram_limit_mb`` 0 = a quarter of the PC's RAM; ``idle_close_min`` with no output."""

    max_clis: int = 2
    ram_limit_mb: int = 0
    idle_close_min: int = 10


@dataclass(frozen=True)
class Usage:
    running: int
    queued: int
    cli_mb: float
    app_mb: float

    @property
    def total_mb(self) -> float:
        return self.cli_mb + self.app_mb


def resource_settings(config: object) -> ResourceSettings:
    """Read ``resources``. Missing or invalid fields use the defaults; numbers are clamped."""
    raw = config.get("resources") if isinstance(config, dict) else None
    block = raw if isinstance(raw, dict) else {}
    return ResourceSettings(
        max_clis=_int(block.get("max_clis"), 2, 1, 6),
        ram_limit_mb=_int(block.get("ram_limit_mb"), 0, 0, 262144),
        idle_close_min=_int(block.get("idle_close_min"), 10, 1, 240),
    )


def with_resources(config: object, **changes) -> dict:
    """Copy ``config`` with ``resources`` fields changed. The input is not changed."""
    data = dict(config) if isinstance(config, dict) else {}
    block = data.get("resources")
    copied = dict(block) if isinstance(block, dict) else {}
    copied.update(changes)
    data["resources"] = copied
    return data


def limit_mb(settings: ResourceSettings, total_ram_mb: float) -> int:
    return settings.ram_limit_mb or max(1024, int(total_ram_mb) // 4)


def usage(runs: Sequence, app_mb: float, tree_mb: Callable[[int], float | None]) -> Usage:
    """The app's RSS plus each running CLI's process tree; queued runs hold no memory."""
    live = [r for r in runs if not r.queued and r.pid]
    return Usage(running=len(live), queued=sum(1 for r in runs if r.queued),
                 cli_mb=float(sum(tree_mb(r.pid) or 0.0 for r in live)), app_mb=float(app_mb))


def to_close(runs: Sequence, idle_after_s: float) -> list:
    """Running CLIs with no output line for ``idle_after_s``; a run still printing is working and stays."""
    return [r for r in runs if not r.queued and r.pid and r.idle_s >= idle_after_s]


def size(mb: float) -> str:
    return f"{mb / 1024:.1f} GB" if mb >= 1024 else f"{mb:.0f} MB"


def status_line(use: Usage) -> str:
    """Tray tooltip and menu line: how many CLIs, how many wait, how much RAM in all."""
    head = f"{use.running} CLI{'s' if use.running != 1 else ''} running" if use.running else "No CLI running"
    queued = f" · {use.queued} queued" if use.queued else ""
    return f"{head}{queued} · {size(use.total_mb)} RAM"


def warn_text(use: Usage, limit: float, closed: Sequence) -> str:
    """The watchdog's notice: the use against the limit and which idle CLIs it closed."""
    head = f"CLI Avatars uses {size(use.total_mb)} (limit {size(limit)})."
    if not closed:
        return head + " Working CLIs keep running; nothing idle to close."
    names = ", ".join(f"{NAMES.get(r.cli, r.cli)} in {r.room_id} (idle {int(r.idle_s // 60)} min)" for r in closed)
    return f"{head} Closed: {names}."


def _int(value: object, default: int, low: int, high: int) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return default
    return min(high, max(low, int(value)))
