"""YOU-ON-MAP.4 on the Dungeon floor: the sample room's objects, who uses them, their cues.

``update`` runs inside ``LifeView.update`` and ``paint`` inside ``LifeView.paint`` (its image cache is shared): one
canvas image per object, changed only when its art step does. A click on an object, or your avatar dropped next to
one (``you_hand``), walks it to the object's spot and the use starts when it arrives, with its cue (the cues switch
mutes it); walking away ends it. Now and then an idle bot of the room uses one. The map editor on: clicks are its.
"""

from __future__ import annotations

import logging
import math

from cli_avatars.app import cues, idle_life, room_objs
from cli_avatars.app import room_objs_art as art
from cli_avatars.app.av_roster import USER_ID

TAG = "room-obj"
STRAIGHT_S = 45.0  # the painting stays true this long
BOB_SLOW = 8.0
FACE = {room_objs.CHAIR: -1}
_log = logging.getLogger("cli_avatars.room_objs")


class ObjsView:
    def __init__(self) -> None:
        self.plays = room_objs.Plays()
        self.objs: list = []
        self.straight: dict[str, float] = {}
        self.bots: dict[str, tuple[tuple[float, float], int]] = {}
        self.boxes: dict[str, tuple[float, float, int]] = {}  # anchor on the canvas, scale
        self._slot: int | None = None

    def obj(self, oid: str | None):
        return next((o for o in self.objs if o.oid == oid), None)


def view_for(book) -> ObjsView:
    found = getattr(book, "_room_objs", None)
    if found is None:
        found = book._room_objs = ObjsView()
    return found


def _face(obj) -> int:
    return FACE.get(obj.kind) or obj.face(0)


def update(life, hall, plan, agents: dict, busy: set, now: float) -> set[str]:
    """The bots held at an object this frame."""
    view = view_for(life.book)
    view.objs = room_objs.place(hall._plan[0] if hall._plan else None)
    you = getattr(life.book, "_you", None)
    mine = view.obj(view.plays.using(USER_ID))
    if mine is not None and (you is None or you.feet is None or math.dist(you.feet, mine.spots[0]) > 0.05):
        view.plays.stop(USER_ID, now)
    for aid in [a for a in view.bots if a in busy or a not in agents
                or getattr(agents[a], "status", "") in idle_life.WORKING]:
        view.plays.stop(aid, now)
    if view.objs:
        room = view.objs[0].room
        free = [aid for aid, agent in agents.items() if not getattr(agent, "parent_id", None) and aid not in busy
                and getattr(agent, "status", "") not in idle_life.WORKING + idle_life.HELD
                and aid not in hall._trips and hall.room_of(aid) == room]
        found = room_objs.turn(view.objs, free, view.plays, now)
        if found is not None and found[2] != view._slot:
            aid, obj, view._slot = found
            start = hall._feet.get(aid) or hall._where(plan, aid, now)[0]
            path = plan.route(start, obj.room, obj.spots[0])
            eta = now + hall._seconds(path)
            hall._trips[aid] = (path, now, eta)
            view.plays.start(obj, aid, now, eta)
            view.bots[aid] = (obj.spots[0], _face(obj))
    for what, oid, who in view.plays.step(now):
        obj = view.obj(oid)
        if what == room_objs.PLAY and obj is not None:
            cues.play(life.app, room_objs.CUES[obj.kind])
            if obj.kind == room_objs.PAINTING:
                view.straight[oid] = now + STRAIGHT_S
        elif what == room_objs.END and view.bots.pop(who, None) is not None and who in agents:
            hall.move(who, hall.room_of(who), now, keep=False)
    return set(view.bots)


def rest(book, aid: str):
    """``(feet, face)`` of a bot held at an object, else None."""
    view = getattr(book, "_room_objs", None)
    return view.bots.get(aid) if view is not None else None


def pose(book, now: float) -> tuple[bool, int | None]:
    """Your avatar at its object: ``(seated, the way it faces)``; ``(False, None)`` away from one."""
    view = getattr(book, "_room_objs", None)
    obj = view.obj(view.plays.using(USER_ID)) if view is not None else None
    if obj is None or view.plays.phase(obj.oid, now)[0] != room_objs.PLAY:
        return False, None
    return obj.kind == room_objs.CHAIR, _face(obj)


def paint(life, scene, painter, now: float, keep: set) -> None:
    view = view_for(life.book)
    scale = max(1, int(painter._scale))
    view.boxes = {}
    for obj in view.objs:
        state, t = view.plays.phase(obj.oid, now)
        step = art.step_of(obj.kind, state, t if state != room_objs.IDLE else now / BOB_SLOW)
        at = painter.to_canvas(*obj.centre)
        if at is None:
            continue
        keep.add(obj.oid)
        key = ("robj", obj.kind, state, step, view.straight.get(obj.oid, 0.0) > now, scale)
        life._image(scene, obj.oid, key, at, TAG)
        view.boxes[obj.oid] = (at[0], at[1], scale)


def at(app, x: float, y: float):
    """The object whose drawn pixels are under canvas ``(x, y)``; None with the map editor on."""
    from cli_avatars.app import map_editor_view

    view = getattr(getattr(app, "places", None), "_room_objs", None)
    if view is None or map_editor_view.on(app):
        return None
    for oid, (ox, oy, scale) in view.boxes.items():
        obj = view.obj(oid)
        sprite = art.frame(obj.kind, room_objs.IDLE, 0)
        px, py = int((x - ox) // scale + sprite.ax), int((y - oy) // scale + sprite.ay)
        if 0 <= px < sprite.image.width and 0 <= py < sprite.image.height and sprite.image.getpixel((px, py))[3] > 60:
            return obj
    return None

