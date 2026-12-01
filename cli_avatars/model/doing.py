"""BOTDOING: what an avatar is on, for its nameplate's second line and the HUD's working and idle count.

Working is busy, thinking or subagent: the line is the bot's task title, else its status line, else the state word
with the tool (a CLI session has no task text). Idle shows ``idle · <age>`` since the last activity: under a minute
just ``idle``, then whole minutes, hours, days (45m, 1h, 3h, 2d). Needs you and error keep their word. No Tk.
"""

from __future__ import annotations

import time

WORKING = frozenset({"busy", "thinking", "subagent"})
WORDS = {"blocked": "needs you"}
WIDTH = 24  # characters on the second line; a longer one ends in "…"
_now = time.time


def word(status: str) -> str:
    return WORDS.get(status, status or "idle")


def age(seconds: float) -> str:
    """Compact idle age: "" under a minute, else 45m, 1h, 3h, 2d (whole units, rounded down)."""
    seconds = max(0.0, seconds)
    for unit, size in (("d", 86400), ("h", 3600), ("m", 60)):
        if seconds >= size:
            return f"{int(seconds // size)}{unit}"
    return ""


def line(agent) -> str:
    """The nameplate's second line for ``agent``."""
    status = getattr(agent, "status", "") or "idle"
    if status in WORKING:
        text = getattr(agent, "task_title", "") or getattr(agent, "status_line", "")
        if not isinstance(text, str) or not text:
            parts = [word(status)]
            if agent.tool:
                parts.append(f"→{agent.tool[:10]}")
            if getattr(agent, "subagents", 0) > 0:
                parts.append(f"⚡{agent.subagents}")
            text = " ".join(parts)
    elif status == "idle":
        since = age(_now() - float(getattr(agent, "last_seen", 0) or _now()))
        text = f"idle · {since}" if since else "idle"
    else:
        text = word(status)
    return text if len(text) <= WIDTH else text[:WIDTH - 1] + "…"


def counts(agents, asleep: int = 0) -> tuple[int, int]:
    """(working, idle) over the shown avatars, the demo and subagent children left out; sleeping bots are idle."""
    rows = agents.values() if isinstance(agents, dict) else agents
    shown = [a for a in rows if not getattr(a, "is_demo", False) and not getattr(a, "parent_id", None)]
    working = sum(1 for a in shown if getattr(a, "status", "") in WORKING)
    return working, len(shown) - working + asleep


def caption(working: int, idle: int) -> str:
    return f"working {working} · idle {idle}"
