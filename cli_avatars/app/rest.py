"""IDLE-DUNGEON: the Dungeon at rest. No Claude or Grok CLI working: the map goes dark, the main rooms and the rooms
with a working bot stay lit, and the tick slows down. Any CLI at work, a fade or a hand on the map wakes it at once.

``Rest.update`` runs once a tick with the frame's agents; ``night`` paints what it says. No Tk.
"""

from __future__ import annotations

from cli_avatars.model.doing import WORKING
from cli_avatars.tuning import TUNING

MAIN_KINDS = frozenset({"main", "forge", "park", "apothecary"})
MAIN_NAMES = frozenset({"Apothecary"})
REST_MS = 125       # 8 fps while resting and seen
HIDDEN_MS = 500     # 2 fps while resting and minimized
AWAKE_S = 3.0       # a pointer or key on the map keeps the full rate this long
FADE_S = {"dusk": 2.4, "dawn": 0.7, "shift": 1.0}


def full_ms() -> int:
    return 1000 // max(1, TUNING.overlay_fps)


def cli_working(agents) -> bool:
    """A Claude or Grok session (not a bot, not the demo) is busy, thinking or running subagents."""
    rows = agents.values() if isinstance(agents, dict) else agents
    return any(getattr(a, "status", "") in WORKING and not getattr(a, "is_demo", False)
               and getattr(a, "source", "") != "bot" for a in rows)


def main_room(room: dict) -> bool:
    """The app's own rooms: the Atelier, the Forja, the Apothecary, the park; and those marked ``awake`` (MVP.3)."""
    return bool(room.get("atelier") or room.get("awake")) or room.get("kind") in MAIN_KINDS \
        or room.get("name") in MAIN_NAMES


def lit_rooms(layout: dict | None, bot_rooms) -> frozenset[str]:
    """Names of the rooms that stay lit at rest: the main ones, ``bot_rooms``, and a corridor between two lit rooms."""
    rooms = [r for r in (layout or {}).get("rooms") or [] if isinstance(r, dict) and isinstance(r.get("name"), str)]
    lit = {r["name"] for r in rooms if not r.get("corridor") and main_room(r)} | set(bot_rooms or ())
    rects = {r["name"]: _rect(r) for r in rooms}
    for room in rooms:
        box = rects[room["name"]]
        if room.get("corridor") and box is not None:
            if sum(1 for name in lit if rects.get(name) and _touch(box, rects[name])) >= 2:
                lit.add(room["name"])
    return frozenset(lit)


def _rect(room: dict) -> tuple[int, int, int, int] | None:
    origin, size = room.get("origin"), room.get("size")
    if not (isinstance(origin, list) and isinstance(size, list) and len(origin) == 2 and len(size) == 2):
        return None
    return (origin[0], origin[1], origin[0] + size[0], origin[1] + size[1])


def _touch(a, b) -> bool:
    return a[0] <= b[2] and b[0] <= a[2] and a[1] <= b[3] and b[1] <= a[3]


class Rest:
    """What the map shows: ``lit`` (``None`` when awake: every room as always) and the fade toward it."""

    def __init__(self) -> None:
        self.lit: frozenset[str] | None = None
        self.was: frozenset[str] | None = None
        self._t0 = 0.0
        self._span = 0.0
        self._awake_until = 0.0

    def update(self, working: bool, lit: frozenset[str], now: float) -> None:
        """``working``: a CLI is at work; ``lit``: the rooms that stay lit at rest."""
        want = None if working else lit
        if want == self.lit:
            return
        if want == self.was and self.progress(now) < 1.0:
            done = self.progress(now)
            self.was, self.lit = self.lit, want
            self._span = FADE_S[self._kind()]
            self._t0 = now - (1.0 - done) * self._span
            return
        self.was, self.lit, self._t0 = self.lit, want, now
        self._span = FADE_S[self._kind()]

    def _kind(self) -> str:
        if self.lit is None:
            return "dawn"
        return "dusk" if self.was is None else "shift"

    def progress(self, now: float) -> float:
        """0 at the start of the fade from ``was`` to ``lit``, 1 when it is done."""
        if self._span <= 0:
            return 1.0
        return max(0.0, min(1.0, (now - self._t0) / self._span))

    def resting(self) -> bool:
        return self.lit is not None

    def poke(self, now: float) -> None:
        """A hand on the map: full rate for ``AWAKE_S``."""
        self._awake_until = now + AWAKE_S

    def interval_ms(self, now: float, hidden: bool, busy: bool = False) -> int:
        """Milliseconds to the next tick: full while awake, fading, poked or ``busy`` (a drag, a desktop actor)."""
        if not self.resting() or busy or self.progress(now) < 1.0 or now < self._awake_until:
            return full_ms()
        return HIDDEN_MS if hidden else REST_MS


def rest_for(app) -> Rest:
    found = getattr(app, "_rest", None)
    if found is None:
        found = Rest()
        app._rest = found
    return found
