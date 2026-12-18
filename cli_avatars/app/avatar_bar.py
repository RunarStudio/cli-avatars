"""AVATAR-BAR: the rules of the floating bubble of active avatars on the Dungeon floor. No Tk.

A compact bubble on one side of the floor (Settings, ``ui.avatar_bar``: left, right, top or bottom; right by default)
with the count of active avatars. The pointer over it opens it along its side into one round portrait per avatar;
a click on one glides the camera to that avatar's room (``avatar_bar_view``). Active: every live CLI session, and
the bots and cast (clones too) that work, wait on you or hold a task.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from cli_avatars.app.av_roster import USER_ID

SIDES = ("right", "left", "top", "bottom")
DEFAULT = "right"
WORKING = ("busy", "thinking", "subagent")
HELD = ("blocked", "error")
THICK = 50     # the bubble's width across its side, screen px
CIRCLE = 38    # one portrait
CELL = 44      # portrait plus gap
MARGIN = 10
RESERVE = {"right": 132, "bottom": 172}  # the map control's corner
OPEN_S, CLOSE_S = 0.2, 0.16
STEPS = 8


@dataclass(frozen=True)
class Face:
    aid: str
    name: str
    skin: str
    status: str
    clone: bool
    task: str = ""


@dataclass(frozen=True)
class Shape:
    side: str
    plate: tuple[int, int, int, int]
    circles: tuple[tuple[int, int], ...]
    fit: int


def side_of(config) -> str:
    """The bar's side from config; anything unknown is the default."""
    ui = config.get("ui") if isinstance(config, dict) else None
    side = ui.get("avatar_bar") if isinstance(ui, dict) else None
    return side if side in SIDES else DEFAULT


def with_side(config, side: str) -> dict:
    """A copy of ``config`` with the bar on ``side``."""
    out = dict(config or {})
    ui = dict(out.get("ui") or {}) if isinstance(out.get("ui"), dict) else {}
    ui["avatar_bar"] = side if side in SIDES else DEFAULT
    out["ui"] = ui
    return out


def is_active(aid: str, agent) -> bool:
    if aid == USER_ID or agent is None:
        return False
    if getattr(agent, "source", "") != "bot":
        return True
    return (getattr(agent, "status", "") in WORKING + HELD or bool(getattr(agent, "task_title", ""))
            or bool(getattr(agent, "clone", False)) or bool(getattr(agent, "failed", False)))


def active(agents: dict) -> list[Face]:
    """Active avatars, the ones that need you first, then the working ones, then by name."""
    out = []
    for aid, agent in agents.items():
        if is_active(aid, agent):
            status = "error" if getattr(agent, "failed", False) else str(getattr(agent, "status", "") or "idle")
            out.append(Face(aid, str(getattr(agent, "name", "") or aid), str(getattr(agent, "skin", "") or ""),
                            status, bool(getattr(agent, "clone", False)), str(getattr(agent, "task_title", "") or "")))
    rank = {s: 0 for s in HELD} | {s: 1 for s in WORKING}
    return sorted(out, key=lambda f: (rank.get(f.status, 2), f.name.lower(), f.aid))


def length(n: int) -> int:
    """The open bubble's length for ``n`` portraits."""
    return max(THICK, n * CELL + THICK - CELL)


def shape(side: str, size, n: int, k: float) -> Shape:
    """Plate box and the portrait centres shown, ``k`` open (0 a bubble, 1 the full row); capped to fit the view."""
    side = side if side in SIDES else DEFAULT
    w, h = int(size[0]), int(size[1])
    along = h if side in ("left", "right") else w
    room = along - 2 * MARGIN - RESERVE.get(side, 0)
    fit = max(1, (room - (THICK - CELL)) // CELL)
    shown = min(max(0, n), fit)
    full = length(shown)
    low, high = MARGIN + full // 2, along - MARGIN - RESERVE.get(side, 0) - full // 2
    mid = min(max(along // 2, low), max(low, high))
    now = round(THICK + (full - THICK) * min(1.0, max(0.0, k)))
    a0, a1 = mid - now // 2, mid - now // 2 + now
    c0 = mid - full // 2 + (THICK - CELL) // 2 + CELL // 2
    centres = [c0 + i * CELL for i in range(shown)] if k > 0 else []
    seen = [c for c in centres if a0 + 2 <= c - CIRCLE // 2 and c + CIRCLE // 2 <= a1 - 2]
    if side in ("left", "right"):
        x0 = MARGIN if side == "left" else w - MARGIN - THICK
        cx = x0 + THICK // 2
        return Shape(side, (x0, a0, x0 + THICK, a1), tuple((cx, c) for c in seen), fit)
    y0 = MARGIN if side == "top" else h - MARGIN - THICK
    cy = y0 + THICK // 2
    return Shape(side, (a0, y0, a1, y0 + THICK), tuple((c, cy) for c in seen), fit)


def hit(s: Shape, x: float, y: float) -> int | None:
    """Index of the portrait under ``(x, y)``."""
    for i, (cx, cy) in enumerate(s.circles):
        if math.hypot(x - cx, y - cy) <= CIRCLE / 2 + 2:
            return i
    return None


def inside(s: Shape, x: float, y: float, slop: int = 4) -> bool:
    x0, y0, x1, y1 = s.plate
    return x0 - slop <= x <= x1 + slop and y0 - slop <= y <= y1 + slop


def ease(k: float, opening: bool, dt: float) -> float:
    """Open amount after ``dt`` seconds toward open or closed."""
    span = OPEN_S if opening else CLOSE_S
    return min(1.0, k + dt / span) if opening else max(0.0, k - dt / span)


def smooth(k: float) -> float:
    return 1.0 - (1.0 - k) ** 3


def step(k: float) -> int:
    """``k`` on the cached plate steps, so a few images serve the whole animation."""
    return round(min(1.0, max(0.0, k)) * STEPS)


def target(heading: str | None, feet_room: str | None, home: str | None) -> str | None:
    """The room to glide to: the one it walks to, else the one under its feet, else its home room."""
    return heading or feet_room or home


def tip_lines(face: Face, room: str) -> list[str]:
    """The parchment tip: its name, its task (else its room), its state."""
    return [face.name, face.task or room or "-", face.status]
