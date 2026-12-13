"""UI-FORGE: map pieces that open a view: the Atelier's pinned board opens the Kanban, the throne the Throne, the
Forja's forge the start card (its bellows and lava only puff and pop). No Tk.

Boxes are in world pixels, the frame ``to_canvas`` maps with the painter's corner: ``x0 + wx * s``.
"""

from __future__ import annotations

PAD = 4


def _box(sprite, uu: float, vv: float, z: float) -> tuple[float, float, float, float]:
    from cli_avatars.app.atelier_stamp import TILE_HALF_H, TILE_HALF_W

    h, w = sprite.data.shape[:2]
    x = (uu - vv) * TILE_HALF_W - sprite.ax
    y = (uu + vv) * TILE_HALF_H - z * TILE_HALF_W - sprite.ay
    return (x - PAD, y - PAD, x + w + PAD, y + h + PAD)


def _union(a, b):
    return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


def boxes(layout: dict | None) -> list[tuple[str, tuple[float, float, float, float]]]:
    """``(view, box)`` for each Atelier's board (``tasks``) and each throne room's dais and throne (``throne``)."""
    from cli_avatars.app import atelier_stamp, forge, throne_stamp

    found = forge.boxes(layout)
    for room in (layout or {}).get("rooms") or []:
        origin = room.get("origin") if isinstance(room, dict) else None
        if not isinstance(origin, list) or len(origin) != 2:
            continue
        if room.get("atelier"):
            u, v, z = dict(atelier_stamp.PLACES)["sketches"]
            found.append(("tasks", _box(atelier_stamp._sprite("sketches"), origin[0] + u, origin[1] + v, z)))
        if room.get("throne"):
            places = dict(throne_stamp.PLACES)
            parts = [_box(throne_stamp._sprite(name), origin[0] + 1 + places[name][0], origin[1] + 1 + places[name][1],
                          places[name][2]) for name in ("dais", "throne")]
            found.append(("throne", _union(*parts)))
    return found


def hit(layout: dict | None, corner, x: float, y: float) -> str | None:
    """The view whose piece is under canvas ``(x, y)``; ``corner`` is the painter's ``(x0, y0, scale)``."""
    if corner is None:
        return None
    x0, y0, s = corner
    wx, wy = (x - x0) / s, (y - y0) / s
    for name, box in boxes(layout):
        if box[0] <= wx <= box[2] and box[1] <= wy <= box[3]:
            return name
    return None


def _under(view, x: float, y: float) -> str | None:
    painter = getattr(getattr(view, "scene", None), "_rooms_painter", None)
    if painter is None or getattr(view, "_center", "dungeon") != "dungeon":
        return None
    return hit(getattr(painter, "layout", None), painter._corner(), x, y)


def open_at(app, x: float, y: float) -> bool:
    """A click on the map: open the view of the piece under it; False when there is none or the map is not shown."""
    view = getattr(app, "dungeon", None)
    name = _under(view, x, y)
    if name is None:
        return False
    if name.startswith("forge"):
        from cli_avatars.app import forge_view

        return forge_view.act(app, name)
    view.show_center(name)
    return True


def hover(view, x: float, y: float) -> None:
    """Hand cursor over a piece that opens a view; written only on entering or leaving one."""
    hot = _under(view, x, y) is not None
    if hot != getattr(view, "_door_hot", False):
        view._door_hot = hot
        view.scene.config(cursor="hand2" if hot else "")
