"""AV.1 in the Dungeon: roster sprites, the user's avatar, and the needs-me walk.

``PlaceBook.draw_inside`` calls ``hall(book)`` each frame. The look and walk
rules live in ``av_roster`` and ``needs_walk`` so other views can share them.
With rooms painted (MOVE.1) every avatar, the user's too, belongs to one room:
it wanders on that floor and changes room only through the doors (``room_floor``).
"""

from __future__ import annotations

import time
import zlib
from contextlib import contextmanager
from dataclasses import replace

from cli_avatars.app import still
from cli_avatars.app.av_roster import (
    GROK,
    USER_ID,
    base_hue,
    bot_hues,
    cast,
    kind_of,
    look_for,
    look_key,
    roster_frame,
)
from cli_avatars.app.needs_walk import Walker, beside, needing, read_rooms, stroll
from cli_avatars.app.room_fit import fit_inside
from cli_avatars.app.room_floor import Plan, along, length, wander
from cli_avatars.app.session_rooms import APOTHECARY, bound_room
from cli_avatars.app.skin_picks import mapping
from cli_avatars.app.throttle import StoreThrottle
from cli_avatars.model.agent import AgentInfo
from cli_avatars.model.crossing import span
from cli_avatars.sprites import anim_clock

USER_SPOT = (0.0, 112.0)
STEP = 44
STROLL = 12
USER_ROOM = "Apothecary"
FEET_UP = 0.08
SNAPSHOT_S = 0.2


def roster_rows(feet: dict, inside: dict, rooms: dict, hues: dict, walking: set,
                body: dict | None = None, picks: dict | None = None) -> list[dict]:
    """PHONE.2: each avatar's feet in layout tiles, room and look, for the phone map; BODY pose and smoke; SKIN pick."""
    out = []
    for aid, spot in feet.items():
        av = inside.get(aid)
        agent = getattr(av, "agent", None)
        if aid != USER_ID and agent is None:
            continue
        kind = "user" if aid == USER_ID else kind_of(agent)
        row = {"id": aid, "kind": kind, "name": "You" if aid == USER_ID else str(getattr(agent, "name", "") or ""),
               "room": rooms.get(aid), "feet": (float(spot[0]), float(spot[1])),
               "face": -1 if getattr(av, "dir", 1) < 0 else 1, "walk": aid in walking}
        if kind == GROK:
            row["hue"] = hues.get(aid, base_hue(aid))
        if aid != USER_ID and look_key(agent) != kind:
            row["look"] = look_key(agent)
        if body and aid in body:
            row.update(body[aid])
        if picks and aid in picks:
            row["skin"] = picks[aid]
        out.append(row)
    return out


class RosterPhotos:
    """The shell cache with the roster square: native crop, body hue, whole scale."""

    def __init__(self, photos, look, scale: int, mirror: bool) -> None:
        self._photos = photos
        self._tail = ("av1", look, int(scale), bool(mirror))
        self._own: dict[tuple, object] = {}

    def get(self, key: tuple, factory):
        look, scale, mirror = self._tail[1:]
        make = lambda: roster_frame(factory(), look, scale, mirror)  # noqa: E731
        if self._photos is not None:
            return self._photos.get(tuple(key) + self._tail, make)
        if key not in self._own:
            self._own[key] = make()
        return self._own[key]


def dress(av, photos, room_scale: int, hues: dict[str, int], picks: dict | None = None):
    """Box and photos for the roster look, or the avatar's own sheet when a skin was picked for it (SKIN).
    No rooms painted keeps the desktop size."""
    if room_scale < 1 or (picks and av.agent.agent_id in picks):
        av._av1_look = None
        return fit_inside(av, photos, room_scale), None
    look = look_for(av.agent, hues)
    if getattr(av, "_av1_look", None) != look:
        av._av1_look = look
        av._draw_sig = None
    av._room_scale = room_scale
    av.aw = av.ah = look.size * room_scale
    return RosterPhotos(photos, look, room_scale, getattr(av, "dir", 1) < 0), look


@contextmanager
def wearing(av, look):
    """Draw with the roster sheet. The scanner's agent keeps its own skin."""
    real = av.agent
    if look is not None and real.skin != look.skin:
        av.agent = replace(real, skin=look.skin)
    try:
        yield
    finally:
        av.agent = real


def hall(book) -> "Hall":
    found = getattr(book, "_hall", None)
    if found is None:
        found = Hall(book)
        book._hall = found
    return found


class Hall:
    def __init__(self, book) -> None:
        from cli_avatars.app.crossing import speed

        self.book = book
        self.walker = Walker(speed=speed())
        self.hues: dict[str, int] = {}
        self.user = None
        self._read = StoreThrottle()
        self._plan = None
        self._trips: dict[str, tuple[list, float, float]] = {}
        self._feet: dict[str, tuple[float, float]] = {}
        self._sent: dict[str, str] = {}
        self._now = 0.0
        self._chat = StoreThrottle(1.0)
        self._tail = None
        self._manual: dict[str, float] = {}
        self._out: dict[str, tuple[str, float]] = {}
        self._cue_at: dict[str, float] = {}
        self.snapshot: tuple[float, list[dict]] | None = None

    def plan(self) -> Plan | None:
        """Rooms of the painted layout, or None while the plain floor shows."""
        painter = getattr(self.book._scene(), "_rooms_painter", None)
        layout = getattr(painter, "layout", None)
        if layout is None or self._scale() < 1 or not callable(getattr(painter, "to_canvas", None)):
            return None
        if self._plan is None or self._plan[0] is not layout:
            self._plan = (layout, Plan.from_layout(layout))
        return self._plan[1] if self._plan[1].floors else None

    def room_of(self, aid: str) -> str | None:
        plan = self.plan()
        if plan is None:
            return None
        if plan.floor(self._sent.get(aid, "")) is not None:
            return self._sent[aid]
        saved = self.book._file.rooms.get(aid) if hasattr(self.book, "_file") else None
        if plan.floor(saved or "") is not None:
            return saved
        if aid == USER_ID:
            return USER_ROOM if plan.floor(USER_ROOM) else plan.floors[-1].name
        av = self.book.app._inside.get(aid)
        agent = getattr(av, "agent", None)
        bound = bound_room(self._plan[0], agent)
        if plan.floor(bound or "") is not None:
            return bound
        if plan.floor(APOTHECARY) is not None:
            return APOTHECARY
        key = str(getattr(agent, "project", "") or aid) if getattr(agent, "source", "") == "bot" else aid
        rooms = [f for f in plan.floors if not f.corridor] or plan.floors
        return rooms[zlib.crc32(key.encode("utf-8")) % len(rooms)].name

    def home_room(self, aid: str) -> str | None:
        """DRAG.GLOW: the room ``aid`` was moved to, else the room it stands in, else its picked room."""
        plan = self.plan()
        if plan is None:
            return None
        saved = self.book._file.rooms.get(aid) if hasattr(self.book, "_file") else None
        if plan.floor(saved or "") is not None:
            return saved
        feet = self._feet.get(aid)
        return (plan.room_at(*feet) if feet is not None else None) or self.room_of(aid)

    def move(self, aid: str, room: str, now: float, keep: bool = True) -> bool:
        """Walk ``aid`` (or the user) to ``room`` through the doors; ``keep`` saves it as the chosen room."""
        plan = self.plan()
        floor = plan.floor(room) if plan is not None else None
        if floor is None or floor.corridor:
            return False
        start = self._feet.get(aid) or self._rest_at(plan, aid, now)[0]
        goal, path, eta = floor.centre(), [start], now
        for _ in range(3):
            goal = floor.centre() if aid == USER_ID else wander(floor, aid, eta)[0]
            path = plan.route(start, room, goal)
            eta = now + self._seconds(path)
        self._trips[aid] = (path, now, eta)
        self._sent[aid] = room
        set_room = getattr(self.book, "set_room", None)
        if keep:
            self._manual[aid] = now
        if keep and callable(set_room):
            set_room(aid, room)
        return True

    def drop(self, aid: str, x: float, y: float, now: float) -> bool:
        """A drag released on a room's floor at canvas ``(x, y)`` moves ``aid`` into that room."""
        plan = self.plan()
        tile = self.book._scene()._rooms_painter.to_tile(x, y) if plan is not None else None
        room = plan.room_at(*tile) if tile is not None else None
        if room is None or plan.floor(room).corridor:
            return False
        self._feet[aid] = plan.floor(room).clamp(*tile)
        self._trips.pop(aid, None)
        return self.move(aid, room, now)

    def user_box(self) -> tuple[float, float, float, float] | None:
        av = self.user
        if av is None:
            return None
        return (av.x, av.y, av.x + av.aw, av.y + av.ah)

    def user_feet(self, now: float | None = None) -> tuple[float, float] | None:
        plan = self.plan()
        if plan is None:
            return None
        return self._where(plan, USER_ID, self._now if now is None else now)[0]

    def place(self, spots: dict, now: float) -> dict:
        """Canvas spots for the settled avatars: room floors when rooms show, the ring otherwise."""
        plan = self.plan()
        if plan is None:
            return self.stroll(self.walk(spots, now), now)
        self._now = now
        inside = self.book.app._inside
        agents = {aid: inside[aid].agent for aid in spots if aid in inside}
        self.hues = bot_hues(aid for aid, agent in agents.items() if kind_of(agent) == GROK)
        cast(agents, getattr(self.book.app, "config", None))
        self._meet(agents, now)
        topics, cards = self._rooms()
        from cli_avatars.app import body_view, boss_view, courier_view, life_view, you_view

        you_view.update(self.book, self, plan, agents, topics, cards, now)
        waiting = set(needing(topics, cards, agents))
        posed = body_view.update(self.book, self, plan, agents, topics, cards, now)
        posed |= life_view.update(self.book, self, plan, agents, posed | waiting, now)
        courier_view.update(self.book, self, plan, now)
        boss_view.update(self.book, self, plan, now)
        need = waiting - posed
        user = self._where(plan, USER_ID, now)[0]
        self._feet[USER_ID] = user
        floor = plan.floor(self.room_of(USER_ID))
        order = sorted(need | (self.walker.walking() & set(spots)))
        homes = {aid: self._where(plan, aid, now) for aid in spots}
        paths = {}
        for index, aid in enumerate(order):
            if aid in homes:
                side = 1.375 * (1 if index % 2 == 0 else -1) * (index // 2 + 1)
                goal = floor.clamp(user[0] + side, user[1] - side)
                paths[aid] = plan.route(homes[aid][0], floor.name, goal)
        scale = max(1, self._scale())
        self.walker.step(need & set(spots), {aid: length(p) * scale for aid, p in paths.items()}, now)
        moved = {}
        for aid, (feet, face) in homes.items():
            t = self.walker.progress(aid)
            walked = None
            if t is not None and aid in paths:
                t = anim_clock.ease(t)
                feet, face = along(paths[aid], t)
                walked = t * length(paths[aid]) * scale
            self._feet[aid] = feet
            av = inside.get(aid)
            if av is None:
                continue
            av.frame, av.dir = anim_clock.at(av, now, walked), face
            moved[aid] = self._spot(feet, av)
        self._publish(plan)
        from cli_avatars.app import door_plaque, door_signs, focus_veil, repo_badge, room_title, sandbox_view

        body_view.paint(self.book, self.book._scene(), self, now)
        life_view.paint(self.book, self.book._scene(), self, now)
        door_signs.paint(self.book, self.book._scene(), self, now)
        room_title.paint(self.book, self.book._scene(), self, now)
        sandbox_view.paint(self.book, self.book._scene(), self, now)
        door_plaque.paint(self.book, self.book._scene(), self, now)
        repo_badge.paint(self.book, self.book._scene(), self, now)
        courier_view.paint(self.book, self.book._scene(), self, now)
        boss_view.paint(self.book, self.book._scene(), self, now)
        focus_veil.paint(self.book, self.book._scene(), self, now)
        return moved

    def _meet(self, agents: dict, now: float) -> None:
        """ORCH.ROOM: guests walk to the room they meet in, and home when the meeting ends."""
        from cli_avatars.app import cues, orch_rooms

        homes = orch_rooms.orchestrators(self._plan[0], agents)
        away = {aid for aid, agent in agents.items() if getattr(agent, "status", "") in orch_rooms.AWAY}
        want = orch_rooms.meetings(self._talk(), homes, now, away, self._manual) if len(homes) > 1 else {}
        for aid, (room, began) in want.items():
            if self._out.get(aid) != (room, began) and self.move(aid, room, now, keep=False):
                self._cue_at[aid] = self._trips[aid][2]
        for aid, (_room, began) in self._out.items():
            if aid in want:
                continue
            self._cue_at.pop(aid, None)
            if self._manual.get(aid, float("-inf")) < began:
                self._sent.pop(aid, None)
                self.move(aid, self.room_of(aid), now, keep=False)
        self._out = want
        for aid, at in list(self._cue_at.items()):
            if now >= at:
                self._cue_at.pop(aid)
                cues.play(self.book.app, "arrive")

    def _talk(self) -> list:
        """Chat rows between agents in the last hour, read at most once a second."""
        directory = getattr(self.book.app, "_chat_directory", None)
        if not callable(directory):
            return []
        try:
            return self._chat.get(lambda: self._read_talk(directory()))
        except Exception:
            return []

    def _read_talk(self, directory) -> list:
        from pathlib import Path

        from chatlog import ChannelTail
        from cli_avatars.app.orch_rooms import talk_rows

        if self._tail is None or self._tail.directory != Path(directory):
            self._tail = ChannelTail(directory)
        since = time.time() - 3600.0
        return talk_rows(line for line in self._tail.poll() if line.ts >= since)

    def _publish(self, plan: Plan) -> None:
        """At most five times a second: who stands where, for the phone view's thread to read."""
        stamp = time.monotonic()
        last = self.snapshot
        if last is not None and stamp - last[0] < SNAPSHOT_S:
            return
        before = {row["id"]: row["feet"] for row in last[1]} if last is not None else {}
        feet = dict(self._feet)
        walking = {aid for aid, spot in feet.items() if before.get(aid) not in (None, spot)}
        rooms = {aid: plan.room_at(*spot) for aid, spot in feet.items()}
        view = getattr(self.book, "_body", None)
        body = view.public({aid: self.room_of(aid) for aid in feet}) if view is not None else None
        from cli_avatars.app.life_view import public as life_public
        from cli_avatars.app.you_view import public as you_public

        body = life_public(self.book, you_public(self.book, body))
        from cli_avatars.app.courier_view import rows as courier_rows

        found = roster_rows(feet, self.book.app._inside, rooms, self.hues, walking, body, mapping(self.book.app))
        self.snapshot = (stamp, found + courier_rows(self.book))

    def dress(self, av, photos, room_scale: int, hues: dict[str, int]):
        """``dress`` with the app's skin picks."""
        return dress(av, photos, room_scale, hues, mapping(self.book.app))

    def _where(self, plan: Plan, aid: str, now: float) -> tuple[tuple[float, float], int]:
        trip = self._trips.get(aid)
        if trip is not None:
            path, start, eta = trip
            if now < eta:
                return along(path, (now - start) / max(1e-6, eta - start))
            self._trips.pop(aid, None)
        return self._rest_at(plan, aid, now)

    def _rest_at(self, plan: Plan, aid: str, now: float) -> tuple[tuple[float, float], int]:
        floor = plan.floor(self.room_of(aid))
        if aid == USER_ID:
            from cli_avatars.app.you_view import rest as you_rest

            return you_rest(self.book, floor)
        from cli_avatars.app.body_view import rest
        from cli_avatars.app.life_view import rest as life_rest

        return life_rest(self.book, aid, now) or rest(self.book, floor, aid, now)

    def _seconds(self, path) -> float:
        return length(path) * max(1, self._scale()) / max(1.0, self.walker.speed)

    def _spot(self, feet: tuple[float, float], av) -> tuple[float, float]:
        """Sprite centre whose feet stand on ``feet``."""
        painter = self.book._scene()._rooms_painter
        x, y = painter.to_canvas(*feet)
        size = look_for(av.agent, self.hues).size * max(1, self._scale())
        return (x, y - size * (0.5 - FEET_UP))

    def walk(self, spots: dict, now: float) -> dict:
        """Spots with every needing avatar moved toward its place beside the user."""
        inside = self.book.app._inside
        agents = {aid: inside[aid].agent for aid in spots if aid in inside}
        self.hues = bot_hues(aid for aid, agent in agents.items() if kind_of(agent) == GROK)
        cast(agents, getattr(self.book.app, "config", None))
        topics, cards = self._rooms()
        need = set(needing(topics, cards, agents))
        user, gap = self.user_spot(), STEP * self._scale()
        order = sorted(need | (self.walker.walking() & set(spots)))
        goals = {aid: beside(user, index, gap) for index, aid in enumerate(order)}
        spans = {aid: span(*spots[aid], *goals[aid]) for aid in order if aid in spots}
        self.walker.step(need & set(spots), spans, now)
        moved = dict(spots)
        for aid in order:
            at = self.walker.at(aid, spots[aid], goals[aid]) if aid in spots else None
            if at is not None:
                moved[aid] = at
        return moved

    def stroll(self, spots: dict, now: float) -> dict:
        """Settled avatars pace near their spot; every one animates. Walkers keep their path."""
        inside = self.book.app._inside
        reach = STROLL * max(1, self._scale())
        moved = dict(spots)
        for aid, home in spots.items():
            av = inside.get(aid)
            if av is None:
                continue
            av.frame = anim_clock.at(av, now)
            if aid not in self.walker.walking():
                moved[aid], av.dir = stroll(home, aid, now, reach)
        return moved

    def user_spot(self) -> tuple[float, float]:
        from cli_avatars.app.inside_spots import _box, _canvas

        scale = max(1, self._scale())
        return _canvas(USER_SPOT[0] * scale, USER_SPOT[1] * scale, _box(self.book))

    def paint_user(self, scene, photos, now: float) -> None:
        from cli_avatars.sprites.registry import REGISTRY
        from cli_avatars.world.avatar import Avatar

        if self.user is None:
            agent = AgentInfo(USER_ID, "You", source="user", skin="ember_mage")
            self.user = Avatar(agent, 800, 600, 0, REGISTRY, spring_mode=True)
        av = self.user
        from cli_avatars.app.you_view import paint as you_paint

        if self.plan() is not None and you_paint(self.book, scene, self, now):
            return
        av.frame = anim_clock.at(av, now)
        shown, look = dress(av, photos, self._scale(), {})
        feet = self.user_feet(now) if self.plan() is not None else None
        x, y = self.user_spot() if feet is None else self._spot(feet, av)
        av.x, av.y = x - av.aw / 2.0, y - av.ah / 2.0
        with wearing(av, look):
            try:
                av.draw(scene, shown)
            except Exception:
                return

    def paint_marks(self, scene) -> None:
        """Amber mark over each avatar that waits for the user. Tag: ``inside-sub``."""
        from bubbles import blocked_indicator, place_blocked_mark
        from cli_avatars.app.render import photos_for

        scale = max(1, self._scale())
        photo = None
        for aid, av in self.book.app._inside.items():
            if not self.walker.marked(aid):
                continue
            if photo is None:
                photo = photos_for(self.book.app).get(("av1-need", scale), lambda: blocked_indicator(scale))
            x, y, _w, _h = place_blocked_mark((av.x + av.aw / 2.0 - 4.5 * scale, av.y, av.aw, av.ah), scale)
            try:
                still.pool(scene, "inside-sub").image(x, y, photo)
            except Exception:
                return

    def _rooms(self) -> tuple[list, list]:
        directory = getattr(self.book.app, "_chat_directory", None)
        if not callable(directory):
            return [], []
        try:
            return self._read.get(lambda: read_rooms(directory()))
        except Exception:
            return [], []

    def _scale(self) -> int:
        from cli_avatars.app.dungeon_rooms import rooms_scale

        scene = self.book._scene()
        return rooms_scale(scene) if scene is not None else 0
