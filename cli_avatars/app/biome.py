"""DUNGEON-MAP.7: a project room's biome, from the project's own note. No Tk.

A project's ``CONTEXT.md`` may name a biome in its frontmatter (``biome: cementerio``); ``read`` gives the projects
that name a known one. ``dress`` marks those rooms on the vault map: ``biome``, ``biome_props`` (pieces in tiles from
the room's origin, laid from the biome's ``SLOTS`` by a random seeded with the room id, so the same map draws the
same room) and ``biome_path`` (the straight steps an avatar takes between its doors, ``[u, v, u, v]`` each, drawn
as a worn path; every tile under its feet on them, ``walked``, stays clear of pieces, as does every tile next to a
door).
No key, or one not in ``NAMES``: the room is today's. The kit shell (floor, walls, doors) is never changed; the
biome's art is painted over it (``grave_art``) and its layer animated (``biome_view``).
"""

from __future__ import annotations

import math
import random
import zlib
from pathlib import Path

from cli_avatars.app import map_props
from cli_avatars.app.room_floor import Plan

KEY = "biome"
NAMES = ("cementerio",)
NOTE = "CONTEXT.md"
HALF_W, HALF_H = 16, 8
UP = 74  # layer pixels above the room's back corner: the dead tree's crown
GAPS = 0.12  # share of fence parts left out
STONES = 6  # headstone shapes
MOST = 24  # graves in a room
REACH = 0.2  # of a tile: an avatar's feet
# pieces with a set place, (piece, u, v) on an 18x12 room; a taken one moves to the nearest free tile (the crypt to
# its next place on the back wall). Graves fill the free tiles in rows; a crooked fence closes the front edges.
SLOTS = {"cementerio": (
    ("tree", 2.7, 2.7), ("crypt", 11, 0), ("crypt", 5, 0), ("crypt", 14, 0), ("crypt", 2, 0),
    ("statue", 9.6, 6.5), ("lantern", 6.5, 1.8), ("lantern", 16.4, 7.4), ("lantern", 2.3, 9.5),
    ("candles", 10.7, 7.6), ("candles", 4.3, 3.9), ("candles", 14.6, 10.3),
)}
_MOVES = sorted(((du, dv) for du in range(-9, 10) for dv in range(-9, 10)), key=lambda d: (d[0] ** 2 + d[1] ** 2, d))


def read(root: Path | str, projects) -> dict:
    """``{project: biome}`` for the ``projects`` whose note names a known biome."""
    from vault import layout, store

    out = {}
    for project in projects:
        try:
            found = store.head(Path(root) / layout.PROJECTS / project / NOTE).meta.get(KEY)
        except (OSError, ValueError):
            continue
        name = found.strip().lower() if isinstance(found, str) else ""
        if name in NAMES:
            out[project] = name
    return out


def stamp(root: Path | str, projects) -> tuple:
    """Changes when a project's note does: one stat each, no reads."""
    from vault import layout

    out = []
    for project in projects:
        try:
            info = (Path(root) / layout.PROJECTS / project / NOTE).stat()
            out.append((info.st_mtime_ns, info.st_size))
        except OSError:
            out.append(None)
    return tuple(out)


def rooms(layout: dict | None) -> list[dict]:
    return [r for r in (layout or {}).get("rooms") or [] if isinstance(r, dict) and r.get(KEY) in NAMES]


def tiles(prop: dict) -> list[tuple[int, int]]:
    """The room tiles a piece stands on: the open grave takes two, the crypt two of the back wall and their step;
    a stone's mound is ground."""
    kind = prop["piece"].split(":")[0]
    u, v = math.floor(prop["at"][0]), math.floor(prop["at"][1])
    if kind == "crypt":
        return [(u, v), (u + 1, v), (u, v + 1), (u + 1, v + 1)]
    return [(u, v), (u, v + 1)] if kind == "pit" else [(u, v)]


def spec(room: dict) -> tuple:
    """What the room's art is drawn from, hashable: biome, size, pieces, path."""
    return (room[KEY], *room["size"], tuple((p["piece"], *p["at"]) for p in room["biome_props"]),
            tuple(tuple(t) for t in room["biome_path"]))


def px(u: float, v: float) -> tuple[float, float]:
    return (u - v) * HALF_W, (u + v) * HALF_H


def box(w: int, h: int) -> tuple[int, int, int, int]:
    """The art layer of a ``w`` by ``h`` room, in pixels from its origin's: left, top, width, height."""
    return -h * HALF_W - 2, -UP, (w + h) * HALF_W + 4, (w + h) * HALF_H + UP + 6


def dress(built: dict, biomes: dict | None) -> dict:
    """``built`` with each project room named in ``biomes`` marked and given its pieces."""
    biomes = {name: b for name, b in (biomes or {}).items() if b in NAMES}
    if not any(r.get("kind") == "project" and r.get("name") in biomes for r in built["rooms"]):
        return built
    plan = Plan.from_layout(built)
    doors = [(int(p[0]), int(p[1])) for d in plan.doors for p in d.path]
    out = []
    for room in built["rooms"]:
        if room.get("kind") == "project" and room.get("name") in biomes:
            name = biomes[room["name"]]
            room = dict(room, biome=name, biome_props=_props(room, name, walked(plan, room), doors),
                        biome_path=_trail(plan, room))
        out.append(room)
    return dict(built, rooms=out)


def walked(plan: Plan, room: dict) -> set[tuple[int, int]]:
    """The map tiles under an avatar's feet (``REACH`` to each side) on the straight steps between the room's doors."""
    (u0, v0), out = room["origin"], set()
    for au, av, bu, bv in _trail(plan, room):
        steps = max(1, int(max(abs(bu - au), abs(bv - av)) / map_props.STEP))
        for i in range(steps + 1):
            u, v = u0 + au + (bu - au) * i / steps, v0 + av + (bv - av) * i / steps
            out.update((math.floor(u + a), math.floor(v + b)) for a in (-REACH, REACH) for b in (-REACH, REACH))
    return out


def _trail(plan: Plan, room: dict) -> list[list[float]]:
    """The straight steps between the room's doors, from its origin."""
    name, (u0, v0) = room["name"], room["origin"]
    ends = sorted(d.path[0] if d.a == name else d.path[-1] for d in plan.doors if name in (d.a, d.b))
    return [[round(k, 2) for k in (au - u0, av - v0, bu - u0, bv - v0)]
            for n, (au, av) in enumerate(ends) for bu, bv in ends[n + 1:]]


def _props(room: dict, name: str, walked: set, doors: list) -> list[dict]:
    (u0, v0), (w, h) = room["origin"], room["size"]
    rng = random.Random(zlib.crc32(f"project:{room['name']}|{name}".encode()))
    taken: set = set()

    def free(prop: dict) -> bool:
        cells = tiles(prop)
        wall = prop["piece"].startswith("crypt")
        return all((wall or (1 <= u < w and 1 <= v < h)) and (u, v) not in taken and (u0 + u, v0 + v) not in walked
                   and all(abs(u0 + u - a) + abs(v0 + v - b) > 1 for a, b in doors) for u, v in cells)

    def put(piece: str, u: float, v: float, moves=((0, 0),)) -> bool:
        for du, dv in moves:
            prop = {"piece": piece, "at": [round(u + du, 2), round(v + dv, 2)]}
            if free(prop):
                taken.update(tiles(prop))
                out.append(prop)
                return True
        return False

    out: list[dict] = []
    crypt = False
    for kind, u, v in SLOTS[name]:
        if kind == "crypt":
            crypt = crypt or (0 < u < w - 2 and put("crypt", u, v))
        else:
            put(kind, u, v, _MOVES)
    for kind, spots in (("fence:u", [(u + 0.5, h - 0.2) for u in range(1, w)]),
                        ("fence:v", [(w - 0.2, v + 0.5) for v in range(1, h)])):
        for u, v in spots:
            bent = rng.choice((0, 0, 1, 2, 3))
            if rng.random() >= GAPS:
                put(f"{kind}:{bent}", u, v)
    spots = [(u, v) for v in range(1, h - 1) for u in range(1, w)]
    rng.shuffle(spots)
    graves, pit = [], rng.randrange(2, 6)
    for u, v in sorted(spots, key=lambda t: t[1] % 2):  # rows first, then what is left
        if len(graves) == MOST:
            break
        if any(abs(u - a) <= 1 and abs(v - b) <= 1 for a, b in graves):
            continue
        piece = "pit" if len(graves) == pit else f"stone:{rng.randrange(STONES)}:{rng.choice((-1, 0, 0, 1))}"
        if put(piece, u + rng.choice((0.4, 0.5, 0.6)), v + 0.6):
            graves.append((u, v))
    return out
