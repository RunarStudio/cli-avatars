"""DUNGEON-MAP.6: a few dungeon-kit objects along the vault map's corridors. No Tk.

A corridor is only a link between two rooms; ``dress`` sets up to ``MOST`` objects on its floor, picked and placed by
a random seeded with the room id it leads to (``link``) and its part, so a redraw, or a move elsewhere, keeps them
where they were. Never on a tile an avatar walks (the straight steps between the corridor's doors) or next to a door.
"""

from __future__ import annotations

import math
import random
import zlib

from cli_avatars.app.room_floor import Plan

PIECES = ("o24-barril", "o25-barril-tumbado", "o26-pila-de-barriles", "o27-caja-de-madera", "o05-calavera",
          "o07-huesos-cruzados", "o08-calavera-con-vela", "o20-brasero", "o02-cofre")
MOST = 3
EVERY = 5  # floor tiles a corridor needs per object
STEP = 0.05
REACH = 0.45  # half an avatar's width, in tiles


def seed(link: str, part: int) -> int:
    return zlib.crc32(f"{link}|{part}".encode())


def kit_pieces() -> list[str]:
    from cli_avatars.app.dungeon_rooms import load_manifest

    return sorted((load_manifest() or {}).get("pieces") or {})


def dress(built: dict) -> dict:
    """``built`` with objects added to each corridor that names its ``link``."""
    plan = Plan.from_layout(built)
    doors = [(int(p[0]), int(p[1])) for d in plan.doors for p in d.path]
    rooms, parts = [], {}
    for room in built["rooms"]:
        if room.get("corridor") and room.get("link"):
            part = parts[room["link"]] = parts.get(room["link"], -1) + 1
            room = dict(room, structure=room["structure"] + _objects(room, part, plan, doors))
        rooms.append(room)
    return dict(built, rooms=rooms)


def walked(plan: Plan, name: str) -> set[tuple[int, int]]:
    """Tiles of corridor ``name`` an avatar crosses between any two of its doors."""
    ends = [d.path[0] if d.a == name else d.path[-1] for d in plan.doors if name in (d.a, d.b)]
    out = set()
    for n, (au, av) in enumerate(ends):
        for bu, bv in ends[n + 1:]:
            steps = max(1, int(max(abs(bu - au), abs(bv - av)) / STEP))
            for i in range(steps + 1):
                u, v = au + (bu - au) * i / steps, av + (bv - av) * i / steps
                out.update((math.floor(u + a), math.floor(v + b)) for a in (-REACH, REACH) for b in (-REACH, REACH))
    return out


def _objects(room: dict, part: int, plan: Plan, doors: list) -> list[dict]:
    (u0, v0), (w, h) = room["origin"], room["size"]
    busy = walked(plan, room["name"])
    free = [(u, v) for u in range(u0 + 1, u0 + w) for v in range(v0 + 1, v0 + h)
            if (u, v) not in busy and all(abs(u - a) + abs(v - b) > 1 for a, b in doors)]
    rng = random.Random(seed(room["link"], part))
    count = rng.randint(1, min(MOST, len(free) // EVERY)) if len(free) >= EVERY else 0
    out, taken = [], set()
    for u, v in rng.sample(free, len(free)):
        if len(out) == count:
            break
        if any(abs(u - a) <= 1 and abs(v - b) <= 1 for a, b in taken):
            continue
        taken.add((u, v))
        out.append({"piece": rng.choice(PIECES), "at": [u - u0, v - v0]})
    return out
