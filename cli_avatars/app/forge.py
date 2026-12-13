"""FORJA: the forge room, where setup and "is the app OK?" live on the map. No Tk.

A 10x8 room joined by a corridor to the vault map's first room (the Atelier), on the first free point of ``POINTS``;
a room you named Forja keeps the name and this one stays away. The session map (no vault) has no free spot around
the Apothecary for it yet. ``PLACES`` are the pieces
``forge_art`` draws, in tiles from the room's origin. ``boxes`` are the four that answer a click: the central forge
opens the start card (the boot check and the setup rows), the bellows puff, the lava pops and the alarm bell on the
back wall runs a fire drill (``forge_view``).
"""

from __future__ import annotations

from cli_avatars.app import room_place as rp

KIND = "forge"
NAME = "Forja"
SIZE = (10, 8)
SKIN = "cinder-stock"
# south first: the door then sits on the back-right wall, clear of the lava and the hammers on the left one
POINTS = ("s6", "s2", "s8", "s4", "w6", "w2", "n2", "n8")
HALF_W, HALF_H = 16, 8
PAD = 3
TIP = ("Forja", "Click the forge: setup and the app check", "Bellows and lava: sparks. The bell: a fire drill")
TIP_BAD = ("Forja", "A start check failed: click the forge", "The dwarves calm down once it passes")

# piece -> (u, v) of its ground anchor inside the room
PLACES = {"forge": (5.3, 3.7), "anvil": (4.7, 6.8), "bellows": (7.5, 3.4), "trough": (8.6, 6.6), "coal": (9.0, 1.3),
          "ingots": (8.9, 4.7), "rack": (1.0, 5.4), "spout": (1.0, 2.4), "bench": (3.4, 3.3), "grind": (7.1, 7.3),
          "bell": (7.7, 0.7)}
LAVA = (1.2, 1.35, 2.0, 7.45)
POP = (1.6, 4.9)
# click name -> (piece, px box around its anchor: left, up, right, down)
_HOT = {"forge": ("forge", (-30, -44, 30, 14)), "forge:bellows": ("bellows", (-12, -20, 20, 8)),
        "forge:bell": ("bell", (-8, -42, 8, -20))}


def _rect(room: dict) -> rp.Rect:
    return (room["origin"][0], room["origin"][1], room["size"][0], room["size"][1])


def room(layout: dict | None) -> dict | None:
    return next((r for r in (layout or {}).get("rooms") or [] if isinstance(r, dict) and r.get("kind") == KIND), None)


def extend(layout: dict | None) -> dict | None:
    """``layout`` with the Forja and its corridor; unchanged when nothing fits or the name is in use."""
    rooms = [r for r in (layout or {}).get("rooms") or [] if isinstance(r, dict) and r.get("origin")]
    anchor = next((r for r in rooms if r.get("name") and not r.get("corridor")), None)
    if anchor is None or any(str(r.get("name", "")).lower() == NAME.lower() for r in rooms):
        return layout
    used = [_rect(r) for r in rooms]
    rect = _rect(anchor)
    found = next(((p, f) for p in POINTS if (f := rp.place(rect, p, SIZE, [r for r in used if r != rect]))), None)
    if found is None:
        return layout
    return attach(layout, anchor, *found)


def attach(layout: dict, anchor: dict, point: str, placed: rp.Placement) -> dict:
    """``layout`` with the Forja ``placed`` off ``point`` of room ``anchor``: its corridor, its room, the arch."""
    from cli_avatars.app.boss_rooms import _opened
    from cli_avatars.app.custom_rooms import CustomRoom, door_cells, room_items
    from cli_avatars.app.session_rooms import _corridor

    rect = _rect(anchor)
    made = CustomRoom(KIND, NAME, "", "M", SKIN, anchor["name"], point)
    doors = door_cells([made], {made.rid: placed})
    items = room_items(made, placed, doors, _corridor)
    out = list(layout["rooms"])
    if doors.get(anchor["name"]):
        out = [_opened(r, rect, doors[anchor["name"]]) if isinstance(r, dict) else r for r in out]
    for item in items:
        item.pop("custom", None)
        item["build"] = f"{KIND}~{point}"
    hall = items[-1]
    hall["structure"] = [i for i in hall["structure"] if not str(i.get("piece", "")).startswith(("o", "b23-"))]
    hall.update(kind=KIND)
    return dict(layout, rooms=[*out, *items])


def px(u: float, v: float) -> tuple[float, float]:
    return (u - v) * HALF_W, (u + v) * HALF_H


def boxes(layout: dict | None) -> list[tuple[str, tuple[float, float, float, float]]]:
    """``(name, box)`` in world pixels: the forge, the bellows, the bell and the lava channel's middle."""
    found = room(layout)
    if found is None:
        return []
    u0, v0 = found["origin"]
    out = []
    for name, (piece, (left, up, right, down)) in _HOT.items():
        x, y = px(u0 + PLACES[piece][0], v0 + PLACES[piece][1])
        out.append((name, (x + left - PAD, y + up - PAD, x + right + PAD, y + down + PAD)))
    x, y = px(u0 + POP[0], v0 + POP[1])
    out.append(("forge:embers", (x - 14, y - 12, x + 14, y + 12)))
    return out
