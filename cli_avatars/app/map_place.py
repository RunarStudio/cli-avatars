"""DUNGEON-MAP.2: one placer for every room of the vault map. No Tk.

Each room hangs off the root (the Atelier) or a room placed before it, the first of them with a free point, on its
shortest corridor; ``room_place`` keeps it off every room and corridor and ``room_gap`` clear, ``SPACE`` clear first
so the rooms read apart and their titles find room. Points sit every second
tile of each side, so a crowded room still has doors. When no point fits, the room goes past the map's east edge: the
map grows, no room is dropped. ``auto_reflow`` false keeps the rooms of the last layout where they are and fills the
gaps with the new ones; true lays the whole map again. Same wants, same map.
DUNGEON-MAP.3: a ``project`` want hangs off the root or the newest project (a chain); a want with a ``parent`` hangs off that
room only (longer corridors, then the map grows off it); the rest hang off the root or another such room, else any
room. ``Spot.at`` keeps the tree: ``subtree`` is what moves with a room.
DUNGEON-MAP.5: a ``pins`` room stands where the map file puts it, joined to the room it may hang off by the shortest
corridor (up to ``PIN_LEN``); the rest keep off every pin. A pin that does not fit is laid as any room.
"""

from __future__ import annotations

from contextlib import contextmanager
from dataclasses import dataclass, replace

from cli_avatars.app import room_place as rp

ROOT = ""
SPACE = 3  # tiles of dark tried first between rooms, for their titles; then ``room_gap``
PROJECT_SPACE = 10  # tried first around a project room, for its tasks
SIDES = ("e", "s", "n", "w")
PIN_LEN = 24  # longest corridor to a pinned room


@dataclass(frozen=True)
class Want:
    """A room to place: a stable ``key``, its size in tiles, the root points it may use (all when empty), its level,
    whether later rooms may hang off it, the patch its title keeps, the room it hangs off (``""``: free)."""

    key: str
    size: tuple[int, int]
    points: tuple[str, ...] = ()
    level: str = "task"
    anchor: bool = True
    title: rp.Rect | None = None  # kept dark for its title once placed, from the room's origin
    parent: str = ""


@dataclass(frozen=True)
class Spot:
    at: str
    point: str
    placed: rp.Placement


def points(rect: rp.Rect) -> list[str]:
    """Every second tile of each side, from its middle out."""
    out = []
    for side in SIDES:
        length = rect[2] if side in "ns" else rect[3]
        mid = length // 2
        out += [f"{side}{i}" for i in sorted({*range(1, length, 2), mid}, key=lambda i: (abs(i - mid), i))]
    return out


def lay(root: rp.Rect, wants, kept: dict[str, Spot] | None = None, reserved=(), pins=None) -> dict[str, Spot]:
    """Key to spot for every want, in order; ``kept`` (the last layout) stays put unless ``auto_reflow``; no room or
    corridor on ``reserved`` (a title's patch of dark); a ``pins`` key (to its origin) stands there when it fits."""
    spots: dict[str, Spot] = {}
    rects, taken, reserved = {ROOT: root}, [root], list(reserved)

    def take(key: str, spot: Spot) -> None:
        spots[key] = spot
        if hubs.get(key, True):
            rects[key] = spot.placed.room
        if titles.get(key):
            (u, v, _w, _h), (du, dv, w, h) = spot.placed.room, titles[key]
            reserved.append((u + du, v + dv, w, h))
        taken.extend([spot.placed.room, *spot.placed.corridors])

    by = {w.key: w for w in wants}
    sizes = {w.key: tuple(w.size) for w in wants}
    hubs = {w.key: w.anchor for w in wants}
    titles = {w.key: w.title for w in wants}
    pinned = {k: (*at, *sizes[k]) for k, at in (pins or {}).items() if k in sizes}
    if kept and not rp.RULES.auto_reflow:
        for key, spot in kept.items():
            mine = [spot.placed.room, *spot.placed.corridors]
            if key not in pinned and sizes.get(key) == spot.placed.room[2:] and \
                    any(spot.at in pool for pool in _pools(by[key], rects, by)) and \
                    not any(rp.overlaps(r, t) for r in mine for t in [*taken, *pinned.values()]):
                take(key, spot)
    failed: set = set()
    for want in wants:
        if want.key not in spots:
            off = reserved + [r for k, r in pinned.items() if k != want.key and k not in spots]
            spot = _pin(want, pinned.get(want.key), _pools(want, rects, by), taken, off)
            spot = spot or _spot(want, _pools(want, rects, by), taken, off, failed) or _grow(want, rects, taken + off)
            if spot is not None:
                take(want.key, spot)
    return spots


def _pin(want: Want, rect, pools: list, taken: list, off: list) -> Spot | None:
    """``want`` on ``rect``, on the shortest corridor from the first pool with one free; ``None``: it does not fit."""
    gap = rp.RULES.room_gap
    clear = None if rect is None else (rect[0] - gap, rect[1] - gap, rect[2] + 2 * gap, rect[3] + 2 * gap)
    if clear is None or any(rp.overlaps(clear, t) for t in taken + off):
        return None
    for pool in pools:
        best = None
        for anchor, room in pool.items():
            for point in want.points if anchor == ROOT and want.points else points(room):
                for placed in rp.join(room, point, rect, PIN_LEN):
                    if best is not None and placed.length >= best.placed.length:
                        break
                    if not any(rp.overlaps(c, t) for c in placed.corridors for t in taken + off):
                        best = Spot(anchor, point, placed)
                        break
        if best is not None:
            return best
    return None


def subtree(spots: dict[str, Spot], key: str) -> list[str]:
    """``key`` and every room hanging off it, through ``Spot.at``: what moves with it."""
    out, more = [key], True
    while more:
        more = [child for child, spot in spots.items() if spot.at in out and child not in out]
        out += more
    return out


def _pools(want: Want, rects: dict, by: dict) -> list[dict]:
    """The anchors ``want`` may hang off, first choice first."""
    if want.parent:
        return [{k: r for k, r in rects.items() if k == want.parent}]
    if want.level == "project":
        spine = [k for k in rects if k != ROOT and by.get(k, want).level == "project"][::-1]  # newest first: a chain
        return [{k: rects[k] for k in [ROOT, *spine]}]
    free = {k: r for k, r in rects.items() if k == ROOT or (k in by and by[k].level != "project" and not by[k].parent)}
    return [free, rects]


def _spot(want: Want, pools: list, taken: list, reserved: list, failed: set) -> Spot | None:
    """``SPACE`` clear (``PROJECT_SPACE`` for a project), then ``room_gap``, in each pool; a parent's room with
    corridors up to 24; else the map grows off the pool."""
    gap = rp.RULES.room_gap
    clears = (PROJECT_SPACE, max(SPACE, gap), gap) if want.level == "project" else (max(SPACE, gap), gap)
    for pool in pools:
        for clear in clears:
            spot = _find(want, pool, taken, reserved, failed, clear)
            if spot is not None:
                return spot
    if want.parent:
        with _rules(max_project=24, max_task=24):
            spot = _find(want, pools[0], taken, reserved, failed, gap)
        if spot is not None:
            return spot
    return next((s for s in (_grow(want, p, taken + reserved) for p in pools if p) if s), None)


@contextmanager
def _rules(**changes):
    """``room_place``'s rules with ``changes`` for the block."""
    rules = rp.RULES
    rp.configure(replace(rules, **changes))
    try:
        yield
    finally:
        rp.configure(rules)


def _find(want: Want, rects: dict, taken: list, reserved: list, failed: set, gap: int) -> Spot | None:
    """The cheapest point of the first anchor with one free, ``gap`` tiles clear of rooms and off ``reserved``; a
    point that failed stays failed (``taken`` only grows)."""
    with _rules(room_gap=gap):
        return _first(want, rects, taken, reserved, failed)


def _first(want: Want, rects: dict, taken: list, reserved: list, failed: set) -> Spot | None:
    size = tuple(want.size)
    for anchor, rect in rects.items():
        best = None
        for point in want.points if anchor == ROOT and want.points else points(rect):
            key = (anchor, point, size, want.level, rp.RULES.room_gap, rp.RULES.max_for(want.level))
            if key in failed:
                continue
            near = _near(rect, taken, size, want.level)
            mouth = _mouth(rect, point)
            found = None if any(rp.overlaps(mouth, t) for t in near) else rp.place(rect, point, size, near, want.level)
            if found is not None and any(rp.overlaps(r, t) for r in (found.room, *found.corridors) for t in reserved):
                found = None
            if found is None:
                failed.add(key)
            elif best is None or found.length < best.placed.length:
                best = Spot(anchor, point, found)
                if found.length <= rp.RULES.min_len:
                    break
        if best is not None:
            return best
    return None


def _grow(want: Want, rects: dict, taken: list) -> Spot | None:
    """Off the middle of the east side of the room furthest east, its corridor long enough to pass everything."""
    anchor, rect = max(rects.items(), key=lambda row: row[1][0] + row[1][2])
    rules, point = rp.RULES, f"e{rect[3] // 2}"
    longest = max(t[0] + t[2] for t in taken) - rect[0] - rect[2] + rules.min_len + rules.room_gap
    with _rules(max_project=max(rules.max_project, longest), max_task=max(rules.max_task, longest)):
        found = rp.place(rect, point, tuple(want.size), taken, want.level)
    return Spot(anchor, point, found) if found else None


def _mouth(rect: rp.Rect, point: str) -> rp.Rect:
    """The tiles right off ``point`` that every corridor from it crosses."""
    side, c = rp.parse_point(rect, point)
    axis, sign = rp.SIDES[side]
    depth, lo, length = min(rp.RULES.min_len, rp.RULES.width), rect[axis], rect[axis + 2]
    return rp._mk(axis, lo + length if sign > 0 else lo - depth, depth, c - 1, rp.RULES.width)


def _near(rect: rp.Rect, taken: list, size, level: str) -> list:
    """The taken rectangles a placement off ``rect`` can reach."""
    reach = rp.RULES.max_for(level) + max(size) + rp.RULES.room_gap + rp.RULES.width + 2
    box = (rect[0] - reach, rect[1] - reach, rect[2] + 2 * reach, rect[3] + 2 * reach)
    return [t for t in taken if rp.overlaps(t, box)]
