"""MVP.6 on the Dungeon floor (docs/living-dungeon.md): the base cast, its clones, idle bots patrolling and fighting.

The tick's snapshot adds the cast (``join``, no reads). ``LifeView.update`` calls ``update`` each shown frame: the
task links are read again only when their file or the map changed; each cast avatar walks to its task's room or
home (Claude the Atelier, Cursor the Forja), a new clone steps out of its base; idle bots walk a corridor leg now and
then, and ``living.Brawl`` pairs two for a duel where they stand. ``rest`` is where a claimed avatar stays,
``photos`` bends the fight poses and the clone's glass into its frames, ``paint`` draws the effects over the sprites.
Nothing here runs while the Dungeon is minimized: the frame does not paint the rooms then.
"""

from __future__ import annotations

import logging
import time

from cli_avatars.app import living
from cli_avatars.app import living_art as art
from cli_avatars.app.room_floor import facing, wander

FIRST_S = 8.0  # the first duel after the map shows
HOMES = {"claude": "Atelier", "cursor": "Forja"}
GRAVE_HOLD_S = 5.0
WISP_S = 1.8
SPLIT_S = 0.8
REACH = 0.55  # tiles from the duel's centre to each fighter
FX_HZ = 10.0
_log = logging.getLogger("cli_avatars.living")


def world_for(app) -> living.World:
    found = getattr(app, "_living", None)
    if found is None:
        found = app._living = living.World(seed=int(time.time()), first=FIRST_S)
    return found


def join(app, agents: dict) -> None:
    """The tick's agents with the base cast and its clones, under ``ui.mvp``."""
    from cli_avatars.app import vault_atelier

    if vault_atelier.MVP:
        world_for(app).join(agents, time.time())


def view_for(book) -> "LivingView":
    found = getattr(book, "_living_view", None)
    if found is None:
        found = book._living_view = LivingView(book)
    return found


def update(book, hall, plan, agents: dict, routed: set, now: float) -> set[str]:
    """Ids this view walks or holds this frame (the idle life leaves them alone)."""
    from cli_avatars.app import vault_atelier

    if not vault_atelier.MVP:
        return set()
    try:
        return view_for(book).update(hall, plan, agents, routed, now)
    except Exception:
        _log.debug("living update failed", exc_info=True)
        return set()


def rest(book, aid: str, now: float):
    view = getattr(book, "_living_view", None)
    return view.rest(aid, now) if view is not None else None


def photos(book, aid: str, av, shown, look, scale: int, now: float):
    view = getattr(book, "_living_view", None)
    return view.photos(aid, av, shown, look, scale, now) if view is not None and look is not None else None


def paint(book, scene, hall, now: float) -> None:
    view = getattr(book, "_living_view", None)
    if view is None:
        return
    try:
        view.paint(scene, hall, now)
    except Exception:
        _log.debug("living paint failed", exc_info=True)


class LivingView:
    def __init__(self, book) -> None:
        self.book, self.app = book, book.app
        self.world = world_for(self.app)
        self.claimed: set[str] = set()
        self.spots: dict[str, tuple[str, tuple[float, float], int]] = {}  # duel and corpse spots
        self.patrols: dict[str, tuple[str, tuple[float, float], int]] = {}
        self.placed: dict[str, str] = {}
        self.grave: dict[str, tuple[str, float]] = {}
        self.fell: dict[str, float] = {}
        self.split: dict[str, float] = {}
        self._stamp: object = None
        self._rooms: dict[str, str] = {}
        self._hall = self._plan = None
        self._faces: dict[str, int] = {}

    # --- state -------------------------------------------------------------------------------------
    def _root(self):
        return getattr(getattr(self.app, "_session_rooms", None), "_vault", None)

    def update(self, hall, plan, agents: dict, routed: set, now: float) -> set[str]:
        from vault import task_links

        self._hall, self._plan = hall, plan
        root = self._root()
        layout = hall._plan[0] if hall._plan else None
        stamp = (task_links.stamp(root), id(layout)) if root is not None else None
        if root is not None and stamp != self._stamp:
            from cli_avatars.app import mvp_rooms

            self._rooms = mvp_rooms.by_rel(root)
        events = self.world.step(lambda: task_links.load(root) if root is not None else [], agents, routed, now,
                                 self._meet, stamp=stamp if root is not None else 0, rooms_by_rel=self._rooms)
        self._stamp = stamp
        self._place_cast(hall, plan, agents, now)
        self._events(hall, plan, events, now)
        self._patrol(hall, plan, agents, routed, now)
        brawl = self.world.brawl
        fighters = {brawl.fight.a, brawl.fight.b} if brawl.fight else set()
        for aid in [a for a in self.spots if a not in fighters | set(brawl.dead) | set(self.grave)]:
            self.spots.pop(aid)
        self.claimed = fighters | set(brawl.dead) | set(self.grave) | set(self.patrols)
        return set(self.claimed)

    def _place_cast(self, hall, plan, agents: dict, now: float) -> None:
        want = living.rooms(self.world.members, self.world.rooms_by_rel)
        for aid in [a for a in agents if living.is_cast(a)]:
            home = HOMES.get(living.cli_of(aid), "")
            room = want.get(aid) or (home if plan.floor(home) is not None else "")
            if not room or self.placed.get(aid) == room:
                continue
            if aid not in self.placed and not living.is_clone(aid) and room == home:
                hall._sent[aid], self.placed[aid] = room, room  # the cast is already home when the map opens
                hall._trips.pop(aid, None)
                hall._feet.pop(aid, None)
                continue
            base = living.base_id(living.cli_of(aid))
            if aid not in self.placed and living.is_clone(aid) and base in hall._feet:
                hall._feet[aid] = hall._feet[base]
                self.split[aid] = now
            if hall.move(aid, room, now, keep=False):
                self.placed[aid] = room
        for aid in [a for a in self.placed if a not in agents]:
            self.placed.pop(aid)
            self.split.pop(aid, None)

    def _meet(self, a: str, b: str, now: float):
        """Walk ``a`` and ``b`` face to face in ``a``'s room; the seconds until both stand there."""
        hall, plan = self._hall, self._plan
        if hall is None or plan is None:
            return None
        start = hall._feet.get(a) or hall._where(plan, a, now)[0]
        room = plan.room_at(*start)
        if room is None or plan.floor(room).corridor:
            room = hall.room_of(a)
        floor = plan.floor(room or "")
        if floor is None or floor.corridor:
            return None
        pa, pb = _clear(floor, start, [f for aid, f in hall._feet.items() if aid not in (a, b)])
        if pa == pb:
            return None
        took = 0.0
        for aid, goal, other in ((a, pa, pb), (b, pb, pa)):
            begin = hall._feet.get(aid) or hall._where(plan, aid, now)[0]
            path = plan.route(begin, room, goal)
            eta = now + hall._seconds(path)
            hall._trips[aid] = (path, now, eta)
            self.spots[aid] = (room, goal, facing(goal, other))
            self.patrols.pop(aid, None)
            took = max(took, eta - now)
        return took + 0.25

    def _events(self, hall, plan, events, now: float) -> None:
        names = {"hit": "brawl-clash", "die": "brawl-fall", "rise": "brawl-rise"}
        for kind, aid in events:
            if kind in names:
                self._cue(names[kind])
            if kind == "die":
                self.fell[aid] = now
            elif kind == "part" or kind == "win":
                self._release(hall, [a for a in list(self.spots) if a not in self.world.brawl.dead], now)
            elif kind == "rise":
                self._rise(hall, plan, aid, now)
        for aid, (_room, until) in list(self.grave.items()):
            if now >= until:
                self.grave.pop(aid)
                hall._sent.pop(aid, None)
                hall.move(aid, hall.room_of(aid), now, keep=False)
        for aid in [a for a, at in self.fell.items() if now - at > self.world.brawl.respawn_s + 5.0]:
            self.fell.pop(aid)

    def _rise(self, hall, plan, aid: str, now: float) -> None:
        self.spots.pop(aid, None)
        grave = living.grave_room(plan.names())
        if grave is None:
            return
        floor = plan.floor(grave)
        layout = hall._plan[0] if hall._plan else None
        feet = floor.clamp(*(_pit(layout, grave) or wander(floor, aid, now)[0]))
        hall._feet[aid] = feet
        hall._trips.pop(aid, None)
        self.grave[aid] = (grave, now + living.RISE_S + GRAVE_HOLD_S)
        self.spots[aid] = (grave, feet, 1)

    def _release(self, hall, aids, now: float) -> None:
        for aid in aids:
            self.spots.pop(aid, None)
            hall.move(aid, hall.room_of(aid), now, keep=False)

    def _patrol(self, hall, plan, agents: dict, routed: set, now: float) -> None:
        brawl = self.world.brawl
        busy = ({brawl.fight.a, brawl.fight.b} if brawl.fight else set()) | brawl.out(now) | set(self.grave)
        idle = living.idle_bots(agents, routed) - busy
        for aid in [a for a in self.patrols if a not in idle]:
            self.patrols.pop(aid)
        corridors = [f.name for f in plan.floors if f.corridor]
        for aid in sorted(idle):
            home = hall.room_of(aid)
            near = [c for c in corridors if len(plan._hops(home, c) or ()) <= 2] if home else []
            want = living.patrol(aid, now, near)
            if want == self.patrols.get(aid, (None,))[0]:
                continue
            if want is None:
                self.patrols.pop(aid, None)
                hall.move(aid, home, now, keep=False)
                continue
            start = hall._feet.get(aid) or hall._where(plan, aid, now)[0]
            goal = wander(plan.floor(want), aid, now + 3.0)[0]
            path = plan.route(start, want, goal)
            hall._trips[aid] = (path, now, now + hall._seconds(path))
            self.patrols[aid] = (want, goal, facing(path[-2], goal) if len(path) > 1 else 1)

    def rest(self, aid: str, _now: float):
        """Where a claimed avatar stands between trips: its duel or corpse spot, its grave, its corridor post."""
        found = self.spots.get(aid) or self.patrols.get(aid)
        return (found[1], found[2]) if found is not None else None

    def _cue(self, name: str) -> None:
        import focus

        from cli_avatars.app import cues

        directory = getattr(self.app, "_chat_directory", None)
        try:
            if callable(directory) and focus.current(directory()) is not None:
                return
        except Exception:
            return
        cues.play(self.app, name)

    # --- drawing -----------------------------------------------------------------------------------
    def photos(self, aid: str, av, shown, look, scale: int, now: float):
        phase, k = self.world.brawl.phase(aid, now)
        if phase == "walk":
            phase = ""
        clone = living.is_clone(aid)
        if not phase and not clone:
            return None
        step = min(art.STEPS - 1, int(k * art.STEPS))
        if phase in ("dead",) or (phase == "fall" and k > 0.8) or (phase == "rise" and k < 0.5):
            av._plate_mode, av._label_box = 2, None
        face = self.spots[aid][2] if aid in self.spots else (-1 if getattr(av, "dir", 1) < 0 else 1)
        mirror = getattr(av, "dir", 1) < 0
        sig = (phase, step, face, clone)
        if getattr(av, "_living_sig", None) != sig:
            av._living_sig = sig
            av._draw_sig = None
        return _Posed(shown, look, scale, mirror, sig, living.cli_of(aid))

    def paint(self, scene, hall, now: float) -> None:
        from cli_avatars.app import still
        from cli_avatars.app.render import photos_for

        painter = getattr(scene, "_rooms_painter", None)
        if painter is None or hall.plan() is None:
            return
        scale = max(1, int(getattr(painter, "_scale", 1) or 1))
        cache = photos_for(self.app)
        marks = still.pool(scene, "inside-sub")
        brawl = self.world.brawl
        tick = int(now * FX_HZ)

        def put(name: str, maker, feet, dx: float, dy: float, *args) -> None:
            at = painter.to_canvas(*feet) if feet is not None else None
            if at is None:
                return
            image = maker(*args)
            key = ("living", name, *args, scale)
            photo = cache.get(key, lambda: image.resize((image.width * scale, image.height * scale), 0))
            if photo is not None:
                marks.image(round(at[0] + dx * scale - image.width * scale / 2), round(at[1] + dy * scale), photo)

        fight = brawl.fight
        if fight is not None and fight.a in hall._feet and fight.b in hall._feet:
            fa, fb = hall._feet[fight.a], hall._feet[fight.b]
            put("blades", art.blades, ((fa[0] + fb[0]) / 2, (fa[1] + fb[1]) / 2), 0, -40 - (tick // 3) % 2,
                (tick // 2) % 2)
            for aid in (fight.a, fight.b):
                phase, k = brawl.phase(aid, now)
                face = self.spots.get(aid, ("", None, 1))[2]
                step = min(art.FX_STEPS - 1, int(k * art.FX_STEPS * 1.6))
                if phase == "hit" and k < 0.6:
                    put("slash", art.slash, hall._feet[aid], 4 * face, -26, step, -face)
                    put("spark", art.spark, hall._feet[aid], 7 * face, -20, step)
        for aid, at in self.fell.items():
            spot = self.spots.get(aid)
            if spot is None or aid not in brawl.dead:
                continue
            t = now - at
            if t > living.FALL_S * 0.8:
                fade = int(max(0.0, t - brawl.respawn_s + 2.5) / 2.5 * (art.STEPS - 1))
                put("bones", art.bones, spot[1], 0, -9, min(art.STEPS - 1, fade))
            if living.FALL_S * 0.6 < t < living.FALL_S * 0.6 + WISP_S:
                step = int((t - living.FALL_S * 0.6) / WISP_S * art.STEPS)
                put("wisp", art.wisp, spot[1], 0, -36, min(art.STEPS - 1, step))
        for aid, (_room, until) in self.grave.items():
            t = now - (until - living.RISE_S - GRAVE_HOLD_S)
            if t < living.RISE_S + 0.4:
                put("beam", art.beam, hall._feet.get(aid), 0, -44,
                    min(art.STEPS - 1, int(t / (living.RISE_S + 0.4) * art.STEPS)))
            if t < 0.9:
                put("burst", art.burst, hall._feet.get(aid), 0, -12, min(art.FX_STEPS - 1, int(t / 0.9 * art.FX_STEPS)))
        for aid, at in self.split.items():
            t = now - at
            if t < SPLIT_S:
                rgb = art.GLASS.get(living.cli_of(aid), art.WHITE)
                put("split", art.burst, hall._feet.get(aid), 0, -12,
                    min(art.FX_STEPS - 1, int(t / SPLIT_S * art.FX_STEPS)), rgb)


def _pit(layout: dict | None, name: str) -> tuple[float, float] | None:
    """The middle of the cemetery's open grave, in map tiles, when its biome has one."""
    for room in (layout or {}).get("rooms") or []:
        if isinstance(room, dict) and room.get("name") == name:
            for prop in room.get("biome_props") or []:
                if str(prop.get("piece", "")).startswith("pit"):
                    return room["origin"][0] + prop["at"][0], room["origin"][1] + prop["at"][1] + 0.5
    return None


def _clear(floor, near, crowd) -> tuple[tuple[float, float], tuple[float, float]]:
    """Two spots face to face on ``floor``, side by side on screen, clear of the ``crowd`` and close to ``near``."""
    a, b, c, d = floor.box()
    best, spots = None, None
    for i in range(5):
        for j in range(5):
            u, v = a + (c - a) * (i + 0.5) / 5, b + (d - b) * (j + 0.5) / 5
            pa, pb = floor.clamp(u - REACH, v + REACH), floor.clamp(u + REACH, v - REACH)
            room = min((min(abs(p[0] - q[0]) + abs(p[1] - q[1]) for p in (pa, pb)) for q in crowd), default=9.0)
            score = min(room, 3.0) * 4.0 - abs(u - near[0]) * 0.1 - abs(v - near[1]) * 0.1 + abs(pa[0] - pb[0])
            if best is None or score > best:
                best, spots = score, (pa, pb)
    return spots


class _Posed:
    """The roster cache with a fight pose or the clone's glass bent into each frame at native pixels."""

    def __init__(self, inner, look, scale: int, mirror: bool, sig: tuple, cli: str) -> None:
        self._inner, self._look, self._scale, self._mirror, self._sig, self._cli = inner, look, scale, mirror, sig, cli

    def get(self, key: tuple, factory):
        from PIL import Image

        from cli_avatars.app.av_roster import roster_frame

        phase, step, face, clone = self._sig

        def make():
            square = roster_frame(factory(), self._look, 1, self._mirror)
            if phase:
                square = art.posed(square, phase, step, face)
            if clone:
                square = art.glass(square, self._cli)
            side = square.width * max(1, self._scale)
            return square.resize((side, side), Image.NEAREST)

        photos = getattr(self._inner, "_photos", None)
        tail = ("living", self._look, self._scale, self._mirror, *self._sig, self._cli)
        if photos is not None:
            return photos.get(tuple(key) + tail, make)
        return make()
