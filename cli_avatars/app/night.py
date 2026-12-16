"""IDLE-DUNGEON: the night over the Dungeon at rest (``rest``), drawn with Tk stipples only.

An unlit room (floor, walls, whoever stands in it) and its floor title sink under a screen of the floor's own dark,
still readable as silhouettes; name plates stay over it. A lit room keeps its colours, and a soft ember halo under
it shows its light spilling onto the dark around its walls. A fade steps through the stipples (gray12 to gray75).
Only the halos are pictures, one per lit room under the floor: a translucent picture over the whole map would be
blended again on every redraw.
"""

from __future__ import annotations

import time

from cli_avatars.app import rest as rest_mod
from cli_avatars.app import still
from cli_avatars.app.dungeon_rooms import TILE_HALF_H, TILE_HALF_W

TAG, GLOW, PLATE = "night", "night-glow", "night-plate"
EMBER = (255, 160, 72)
STIPPLES = ("", "gray12", "gray25", "gray50", "gray75")
FULL = 4                                  # the resting dark: gray75, three pixels in four
WALL_PX = (38, 12)                        # back walls rise this far above a room's, a corridor's floor (1x pixels)
HALO_PX, HALO_A = 12, 0.5                 # the ember halo's blur radius (1x pixels) and strongest alpha


def hull(floor, left: int, top: int, grow: float = 0.0) -> list[tuple[float, float]]:
    """A floor rect's outline in base pixels, its back walls included; ``grow`` pushes it out on every side."""
    def px(u: float, v: float) -> tuple[float, float]:
        return ((u - v) * TILE_HALF_W - left, (u + v) * TILE_HALF_H - top)

    n, e = px(floor.u0, floor.v0), px(floor.u0 + floor.w, floor.v0)
    s, w = px(floor.u0 + floor.w, floor.v0 + floor.h), px(floor.u0, floor.v0 + floor.h)
    up = WALL_PX[1 if getattr(floor, "corridor", False) else 0] + grow
    return [(w[0] - grow, w[1]), (w[0] - grow, w[1] - up), (n[0], n[1] - up), (e[0] + grow, e[1] - up),
            (e[0] + grow, e[1]), (s[0], s[1] + grow)]


def step(was, lit, name: str, t: float) -> int:
    """How dark room ``name`` is ``t`` of the way from ``was`` to ``lit`` (``None``: awake), 0 to ``FULL``."""
    def dark(state) -> int:
        return 0 if state is None or name in state else FULL

    a, b = dark(was), dark(lit)
    return round(a + (b - a) * t)


def glow(was, lit, name: str, t: float) -> float:
    """How lit room ``name``'s ember halo is, 0 to 1."""
    def on(state) -> float:
        return 1.0 if state is not None and name in state else 0.0

    return on(was) + (on(lit) - on(was)) * t


def settle(app, book, agents, hidden: bool) -> rest_mod.Rest:
    """Once a tick: rest or wake, what stays lit, and the next tick's delay (``Rest.next_ms``)."""
    rest = rest_mod.rest_for(app)
    now = time.time()
    scene = book._scene() if hasattr(book, "_scene") else None
    painter = getattr(scene, "_rooms_painter", None)
    layout = getattr(painter, "layout", None)
    if scene is not None and not getattr(rest, "_bound", False):
        for event in ("<Motion>", "<ButtonPress>", "<MouseWheel>"):
            scene.bind(event, lambda _e: rest.poke(time.time()), add="+")
        rest._bound = True
    from cli_avatars.app import map_editor_view

    awake = layout is None or rest_mod.cli_working(agents) or map_editor_view.on(app)
    bots = () if awake else _bot_rooms(book, agents)
    rest.update(awake, rest_mod.lit_rooms(layout, bots), now)
    scanner = getattr(app, "scanner", None)
    if scanner is not None:
        scanner.resting = rest.resting()
    busy = any(getattr(app, name, None) is not None for name in ("_drag_av", "_press_av", "_press_inside"))
    desktop = getattr(book, "desktop_ids", None)
    busy = busy or bool(desktop and desktop()) or bool(getattr(book, "_cross", None))
    rest.next_ms = rest.interval_ms(now, hidden, busy)
    return rest


def _bot_rooms(book, agents) -> set[str]:
    from cli_avatars.app.inside_roster import hall

    rows = agents.values() if isinstance(agents, dict) else agents
    working = [a.agent_id for a in rows if getattr(a, "source", "") == "bot" and a.status in rest_mod.WORKING]
    if not working:
        return set()
    room = hall(book)
    return {name for name in map(room.room_of, working) if name}


def paint(app, book) -> None:
    scene = book._scene() if hasattr(book, "_scene") else None
    if scene is not None:
        titles = getattr(getattr(book, "_room_titles", None), "_items", None) or {}
        night_for(scene).paint(scene, getattr(scene, "_rooms_painter", None), rest_mod.rest_for(app), time.time(),
                               titles, plates(app, scene))


def plates(app, scene) -> list[int]:
    """The inside avatars' name plates and status words."""
    from cli_avatars.app import status_ink

    ink, found = status_ink.marks(scene), []
    for aid, av in list(getattr(app, "_inside", {}).items()):
        found += [i for i in (getattr(av, "lbl_id", None), ink.item(aid)) if i]
    return found


def night_for(scene) -> Night:
    found = getattr(scene, "_night", None)
    if found is None:
        found = Night()
        scene._night = found
    return found


class Night:
    """The night's canvas items: a dark polygon per room, ember halos; each written on change."""

    def __init__(self) -> None:
        self._items: dict[tuple, int] = {}
        self._says: dict[tuple, tuple] = {}
        self._plan = (None, None)
        self._frame = None
        self._art: dict[tuple, tuple] = {}

    def paint(self, scene, painter, rest, now: float, titles=None, plates=()) -> None:
        """Lay, step or drop the night; nothing is written on a frame where nothing changed."""
        t = rest.progress(now)
        base = painter.base() if painter is not None else None
        if (rest.lit is None and t >= 1.0) or base is None or not painter._scale or painter._center is None:
            self.clear(scene)
            return
        if _aqua(scene):
            return  # Aqua draws no stipple: a stippled fill would be solid
        s = painter._scale
        x0 = painter._center[0] - (base.width * s) // 2
        y0 = painter._center[1] - (base.height * s) // 2
        if self._plan[0] != id(painter.layout):
            from cli_avatars.app.room_floor import Plan

            self.clear(scene)
            self._plan, self._art = (id(painter.layout), Plan.from_layout(painter.layout)), {}
        frame = (x0, y0, s, self._plan[0], rest.was, rest.lit, round(t * FULL), round(t * 2), tuple(titles or {}))
        if frame == self._frame:
            return
        self._frame = frame
        left, top = base.info.get("origin", (0, 0))
        wanted = {}
        for floor in self._plan[1].floors:
            dark = step(rest.was, rest.lit, floor.name, t)
            pts = [(x0 + x * s, y0 + y * s) for x, y in hull(floor, left, top)]
            wanted[("room", floor.name)] = (dark, pts, None)
            ember = round(2 * glow(rest.was, rest.lit, floor.name, t))
            wanted[("halo", floor.name)] = (ember, (x0, y0, s, floor, left, top), None)
            item = (titles or {}).get(floor.name)
            box = scene.bbox(item) if item is not None and scene.find_withtag(item) else None
            if box:
                x1, y1, x2, y2 = box
                wanted[("title", floor.name)] = (dark, [(x1, y1), (x2, y1), (x2, y2), (x1, y2)], None)
        for key in [k for k in self._items if k not in wanted]:
            self._drop(scene, key)
        for key, say in wanted.items():
            self._show(scene, key, say)
        still.lift(scene, TAG)
        for item in plates:
            if scene.type(item) and PLATE not in scene.gettags(item):
                scene.addtag_withtag(PLATE, item)
        still.lift(scene, PLATE)
        if scene.find_withtag(GLOW):
            still.below(scene, GLOW, "rooms")

    def _show(self, scene, key: tuple, say: tuple) -> None:
        level, pts, _ = say
        if level <= 0:
            self._drop(scene, key)
            return
        if key[0] == "halo":
            self._halo(scene, key, level, *pts)
            return
        flat = [round(v, 1) for xy in pts for v in xy]
        item = self._items.get(key)
        if item is None or not scene.find_withtag(item):
            self._items[key] = scene.create_polygon(*flat, fill=scene.cget("bg"), outline="", stipple=STIPPLES[level],
                                                    tags=(TAG,))
        else:
            if self._says[key][0] != level:
                scene.itemconfigure(item, stipple=STIPPLES[level])
            still.move(scene, item, *flat)
        self._says[key] = (level, flat)

    def _halo(self, scene, key: tuple, level: int, x0, y0, s, floor, left, top) -> None:
        art = self._art.get((floor.name, s, level))
        if art is None:
            art = self._art[(floor.name, s, level)] = halo(scene, floor, left, top, s, level / 2.0)
        photo, (hx, hy) = art
        xy = (x0 + hx * s, y0 + hy * s)
        item = self._items.get(key)
        if item is None or not scene.find_withtag(item):
            self._items[key] = scene.create_image(*xy, image=photo, anchor="nw", tags=("floor", GLOW))
        else:
            if self._says[key][0] != level:
                scene.itemconfigure(item, image=photo)
            still.move(scene, item, *xy)
        self._says[key] = (level, xy)

    def _drop(self, scene, key: tuple) -> None:
        item = self._items.pop(key, None)
        self._says.pop(key, None)
        if item is not None:
            scene.delete(item)

    def clear(self, scene) -> None:
        self._frame = None
        if scene.find_withtag(PLATE):
            scene.dtag(PLATE, PLATE)
        for key in list(self._items):
            self._drop(scene, key)


def halo(scene, floor, left: int, top: int, scale: int, strength: float):
    """Tk image of a lit room's ember halo at ``scale`` and its top-left in base pixels."""
    from PIL import Image, ImageDraw, ImageFilter, ImageTk

    pts = hull(floor, left, top)
    pad = HALO_PX * 3
    x1, y1 = min(x for x, _ in pts) - pad, min(y for _, y in pts) - pad
    x2, y2 = max(x for x, _ in pts) + pad, max(y for _, y in pts) + pad
    mask = Image.new("L", (int(x2 - x1), int(y2 - y1)), 0)
    ImageDraw.Draw(mask).polygon([(x - x1, y - y1) for x, y in pts], fill=255)
    # never 0 inside the picture: Tk draws one with holes in it many times slower
    alpha = mask.filter(ImageFilter.GaussianBlur(HALO_PX)).point(lambda v: max(1, int(v * HALO_A * strength)))
    art = Image.new("RGBA", mask.size, EMBER + (0,))
    art.putalpha(alpha)
    if scale > 1:
        art = art.resize((art.width * scale, art.height * scale), Image.NEAREST)
    return ImageTk.PhotoImage(art, master=scene), (int(x1), int(y1))


def _aqua(scene) -> bool:
    try:
        return scene.tk.call("tk", "windowingsystem") == "aqua"
    except Exception:
        return False
