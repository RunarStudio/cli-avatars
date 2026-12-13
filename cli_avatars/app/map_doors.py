"""UI-FORGE: map pieces that open a view: the Atelier's pinned board opens the Kanban, the throne the Throne, the
Forja's forge the start card (its bellows and lava only puff and pop). LEFT-COL: a click on a room's title (or on
its floor, when your keeper does not walk there) opens the room's topic chat; a vault task room also opens its card in
the Kanban, with its kept notes. No Tk.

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


def room_topic(layout: dict | None, name: str) -> str | None:
    """The chat topic of room ``name``: its session (or a custom room's topic); None for halls and the Forja."""
    from topics import valid_topic_id

    room = next((r for r in (layout or {}).get("rooms") or [] if isinstance(r, dict) and r.get("name") == name), {})
    topic = room.get("session") or room.get("topic")
    if room.get("corridor") or not isinstance(topic, str) or not valid_topic_id(topic):
        return None
    return topic


def title_at(app, x: float, y: float) -> str:
    """The room whose title is under canvas ``(x, y)``, ``""`` when none."""
    titles = getattr(getattr(app, "places", None), "_room_titles", None)
    scene = app.dungeon.scene
    for name, item in dict(getattr(titles, "_items", None) or {}).items():
        box = scene.bbox(item)
        if box and box[0] <= x <= box[2] and box[1] <= y <= box[3]:
            return name
    return ""


def room_chat(app, x: float, y: float) -> bool:
    """A click on a room's title or floor opens its topic chat; False when it has none or the map is not shown."""
    from cli_avatars.app.new_chat import room_at

    view = getattr(app, "dungeon", None)
    painter = getattr(getattr(view, "scene", None), "_rooms_painter", None)
    if painter is None or getattr(view, "_center", "dungeon") != "dungeon":
        return False
    name = title_at(app, x, y) or room_at(app, int(x), int(y))
    topic = room_topic(getattr(painter, "layout", None), name)
    if topic is None:
        return False
    app._select_topic(topic)
    if topic.startswith("task:"):
        from cli_avatars.app import kanban_window

        kanban_window.open_room_card(app, topic)
    return True


def _title_topic(view, x: float, y: float) -> str | None:
    app, painter = getattr(view, "app", None), getattr(view.scene, "_rooms_painter", None)
    if app is None or painter is None or getattr(view, "_center", "dungeon") != "dungeon":
        return None
    return room_topic(painter.layout, title_at(app, x, y))


def hover(view, x: float, y: float) -> None:
    """Hand cursor over a piece that opens a view or a room's title; written only on entering or leaving one."""
    hot = _under(view, x, y) is not None or _title_topic(view, x, y) is not None
    if hot != getattr(view, "_door_hot", False):
        view._door_hot = hot
        view.scene.config(cursor="hand2" if hot else "")
