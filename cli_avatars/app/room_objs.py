"""YOU-ON-MAP.4: objects an avatar uses, one sample room first (the Atelier): where they stand, how a use runs. No Tk.

Four objects drawn in code (``room_objs_art``): a chair to sit on, a chest whose lid opens on a glint, a bookshelf a
book is pulled from, and a wall painting that hangs crooked until someone straightens it. ``place`` gives the same
tiles for the same map: the bookshelf and the painting on the back walls, the chest and the chair on the free floor
tile nearest their slot, off the room's furniture, the tiles next to a door and, when it can, the straight steps
between its doors. ``Plays`` runs each use: ``walk`` (the avatar is on its way) -> ``play`` -> ``end`` -> idle; one
avatar per object, one object per avatar. ``turn`` sends an idle bot of the room to one object now and then.
"""

from __future__ import annotations

import math
import zlib
from dataclasses import dataclass

from cli_avatars.app.idle_props import Obj
from cli_avatars.app.room_floor import Plan

CHAIR, CHEST, SHELF, PAINTING = "chair", "chest", "bookshelf", "painting"
KINDS = (CHAIR, CHEST, SHELF, PAINTING)
ACTS = {CHAIR: "sit", CHEST: "open", SHELF: "read", PAINTING: "straighten"}
CUES = {CHAIR: "obj-sit", CHEST: "obj-chest", SHELF: "obj-book", PAINTING: "obj-frame"}
PLAY_S = {CHAIR: 6.0, CHEST: 2.6, SHELF: 3.4, PAINTING: 1.4}
END_S = 0.5
SIZE = (12, 9)  # the smallest room the slots fit
# kind: (cell from the room's origin, feet from the cell, on a wall)
SLOTS = {SHELF: ((0, 4), (1.6, 0.5), True), PAINTING: ((11, 0), (0.4, 1.6), True),
         CHEST: ((2, 5), (1.5, 0.5), False), CHAIR: ((8, 7), (0.5, 0.5), False)}
# tiles of the Atelier's code-drawn pieces (desk, plants, easel, scrolls)
DRESSED = ((1, 1), (3, 1), (5, 1), (6, 1), (7, 1), (5, 2), (6, 2), (7, 2), (10, 1), (10, 7))
REACH = 1.3  # tiles: a drop this near an object uses it
EVERY_S = 16.0  # a bot's turn
BOT_KINDS = (CHEST, SHELF, PAINTING)
IDLE, WALK, PLAY, END = "idle", "walk", "play", "end"
_MOVES = sorted(((du, dv) for du in range(-3, 4) for dv in range(-3, 4)), key=lambda d: (d[0] ** 2 + d[1] ** 2, d))


def sample(layout: dict | None) -> dict | None:
    """The sample room of ``layout``: its Atelier, when the slots fit."""
    for room in (layout or {}).get("rooms") or []:
        size = room.get("size") if isinstance(room, dict) else None
        if size and room.get("atelier") and isinstance(room.get("name"), str) \
                and size[0] >= SIZE[0] and size[1] >= SIZE[1]:
            return room
    return None


def place(layout: dict | None) -> list[Obj]:
    """The sample room's four objects (none without one), the same for the same map."""
    if _CACHE.get("layout") is layout:
        return _CACHE["value"]
    room, out = sample(layout), []
    if room is not None:
        from cli_avatars.app import biome, idle_props

        plan = Plan.from_layout(layout)
        u0, v0 = room["origin"]
        doors = [(math.floor(p[0]), math.floor(p[1])) for d in plan.doors for p in d.path]
        walked = biome.walked(plan, room)
        taken = {(u0 + a, v0 + b) for a, b in (*idle_props._used(room), *DRESSED)}
        floor = plan.floor(room["name"])
        for kind in KINDS:
            (a, b), feet, wall = SLOTS[kind]
            cells = [(u0 + a, v0 + b)] if wall else sorted(
                ((u0 + a + du, v0 + b + dv) for du, dv in _MOVES),
                key=lambda c: (c in walked, (c[0] - u0 - a) ** 2 + (c[1] - v0 - b) ** 2, c))
            for u, v in cells:
                spot = (u + feet[0], v + feet[1])
                if not wall and ((u, v) in taken or not floor.holds(u + 0.5, v + 0.5)
                                 or any(abs(u - p) + abs(v - q) <= 1 for p, q in doors)):
                    continue
                if not floor.holds(*spot):
                    continue
                taken.update((u + i, v + j) for i in (-1, 0, 1) for j in (-1, 0, 1))
                out.append(Obj(f"{kind}:{room['name']}", kind, room["name"], (u, v), 1, (spot,), ACTS[kind]))
                break
    _CACHE.update(layout=layout, value=out)
    return out


_CACHE: dict = {}


def near(objs, feet: tuple[float, float], reach: float = REACH) -> Obj | None:
    """The object whose tile or standing spot is nearest ``feet``, within ``reach`` tiles."""
    best = None
    for obj in objs:
        d = min(math.dist(feet, obj.centre), math.dist(feet, obj.spots[0]))
        if d <= reach and (best is None or d < best[0]):
            best = (d, obj)
    return best[1] if best else None


@dataclass(frozen=True)
class Use:
    oid: str
    who: str
    begin: float  # the avatar arrives
    until: float | None  # None: until ``stop`` (the keeper on the chair)


class Plays:
    """Who uses what. ``step`` gives ``(what, oid, who)`` once per change: ``play`` on arrival, ``end``, ``idle``."""

    def __init__(self) -> None:
        self._uses: dict[str, Use] = {}
        self._ended: dict[str, tuple[float, str]] = {}
        self._said: set[str] = set()
        self._events: list[tuple[str, str, str]] = []

    def start(self, obj: Obj, who: str, now: float, arrive: float | None = None, hold: bool = False) -> bool:
        """``who`` sets off to use ``obj``; False while another avatar has it. It lets go of any other object."""
        held = self._uses.get(obj.oid)
        if held is not None and held.who != who:
            return False
        self.stop(who, now)
        begin = max(now, arrive if arrive is not None else now)
        self._ended.pop(obj.oid, None)
        self._said.discard(obj.oid)
        self._uses[obj.oid] = Use(obj.oid, who, begin, None if hold else begin + PLAY_S[obj.kind])
        return True

    def stop(self, who: str, now: float) -> str | None:
        """``who`` lets go of its object (it walked away): the object ends from here."""
        for oid, use in list(self._uses.items()):
            if use.who == who:
                self._uses.pop(oid)
                if now >= use.begin:
                    self._ended[oid] = (now, who)
                self._events.append((END, oid, who))
                return oid
        return None

    def using(self, who: str) -> str | None:
        return next((oid for oid, use in self._uses.items() if use.who == who), None)

    def user(self, oid: str) -> str | None:
        use = self._uses.get(oid)
        return use.who if use is not None else None

    def phase(self, oid: str, now: float) -> tuple[str, float]:
        """``(state, seconds into it)`` of an object."""
        use = self._uses.get(oid)
        if use is not None:
            if now < use.begin:
                return WALK, 0.0
            if use.until is None or now < use.until:
                return PLAY, now - use.begin
            return END, now - use.until
        ended = self._ended.get(oid)
        if ended is not None and now - ended[0] < END_S:
            return END, now - ended[0]
        return IDLE, 0.0

    def step(self, now: float) -> list[tuple[str, str, str]]:
        out, self._events = self._events, []
        for oid, use in list(self._uses.items()):
            if now >= use.begin and oid not in self._said:
                self._said.add(oid)
                out.append((PLAY, oid, use.who))
            if use.until is not None and now >= use.until:
                self._uses.pop(oid)
                self._ended[oid] = (use.until, use.who)
                out.append((END, oid, use.who))
        for oid, (at, who) in list(self._ended.items()):
            if now - at >= END_S:
                self._ended.pop(oid)
                out.append((IDLE, oid, who))
        return out


def turn(objs, aids, plays: Plays, now: float, every: float = EVERY_S) -> tuple[str, Obj, int] | None:
    """This ``every``-second slot's bot and object, the slot with it; None with no idle bot or the object taken.
    The same slot gives the same pair."""
    aids = sorted(a for a in aids if plays.using(a) is None)
    pool = [o for o in objs if o.kind in BOT_KINDS]
    if not aids or not pool:
        return None
    slot = int(now // every)
    h = zlib.crc32(f"{pool[0].room}|{slot}".encode())
    obj = pool[(h >> 8) % len(pool)]
    return None if plays.user(obj.oid) else (aids[h % len(aids)], obj, slot)
