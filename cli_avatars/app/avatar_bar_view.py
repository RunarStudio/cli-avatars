"""AVATAR-BAR on the Dungeon floor: the bubble's canvas items, its hover, its clicks and its Settings row.

``dungeon_nav.paint`` calls ``paint`` each frame: the active list is read, and the canvas is written only where the
bubble changed (``still``). Every image is made once per look and kept: the plate per open step, a portrait per
skin, state and light. The pointer over the bubble opens it with an eased glide (its own short tick) and a soft
``bubble`` cue; leaving folds it. A click on a portrait jumps the camera to that avatar's room and lights the room.
"""

from __future__ import annotations

import time

import numpy as np

from cli_avatars.app import avatar_bar as bar
from cli_avatars.app import still

TAG = "avatar-bar"
TICK_MS = 15
LEAVE_S = 0.3
LABELS = {"right": "Right", "left": "Left", "top": "Top", "bottom": "Bottom"}
RATE = 22050


class Bar:
    def __init__(self) -> None:
        self.k = 0.0
        self.opening = False
        self.left_at: float | None = None
        self.last = time.monotonic()
        self.faces: list[bar.Face] = []
        self.side = bar.DEFAULT
        self.shape: bar.Shape | None = None
        self.lit: int | None = None
        self.plate = None
        self.items: list[list] = []  # [item, key, shown]
        self.tip: list | None = None  # [item, shown key]
        self.ticking = False
        self.pressed: int | None = None


def bar_for(view) -> Bar:
    found = getattr(view, "_avatar_bar", None)
    if found is None:
        found = view._avatar_bar = Bar()
    return found


def attach(view) -> None:
    """Hover in and out of the floor."""
    scene = view.scene
    scene.bind("<Motion>", lambda e: motion(view, e.x, e.y), add="+")
    scene.bind("<Leave>", lambda _e: motion(view, -1, -1), add="+")


def paint(book) -> None:
    """This frame's bubble over the floor."""
    view = getattr(book.app, "dungeon", None)
    if getattr(view, "scene", None) is None:
        return
    b = bar_for(view)
    b.faces = bar.active(_agents(book))
    b.side = bar.side_of(getattr(book.app, "config", None))
    try:
        _draw(view, b)
    except Exception:
        return


def _agents(book) -> dict:
    from cli_avatars.model.place import INSIDE

    inside = getattr(book.app, "_inside", {}) or {}
    actors = getattr(book, "_actors", {}) or {}
    return {aid: getattr(av, "agent", None) for aid, av in inside.items()
            if getattr(actors.get(aid), "where", None) == INSIDE}


def motion(view, x: float, y: float) -> None:
    """The pointer moved: open over the bubble, fold a moment after it leaves, light the portrait under it."""
    b = bar_for(view)
    if b.shape is None:
        return
    over = bar.inside(b.shape, x, y)
    if over and not b.opening and b.faces:
        b.opening, b.last = True, time.monotonic()
        _cue(view.app)
    if over:
        b.left_at = None
    elif b.opening and b.left_at is None:
        b.left_at = time.monotonic()
    lit = bar.hit(b.shape, x, y) if b.k >= 1.0 else None
    if lit != b.lit:
        b.lit = lit
        _cursor(view.scene, lit is not None)
    _draw(view, b)
    _keep_ticking(view, b)


def covers(app, x: float, y: float) -> bool:
    """Whether ``(x, y)`` is on the bubble (the room tip stays away from it)."""
    b = getattr(getattr(app, "dungeon", None), "_avatar_bar", None)
    return b is not None and b.shape is not None and bar.inside(b.shape, x, y)


def press(app, event) -> bool:
    """A press on the bubble is the bubble's (no pan, no avatar drag); a press on the folded orb opens it."""
    view = getattr(app, "dungeon", None)
    b = getattr(view, "_avatar_bar", None)
    if b is None or b.shape is None or not bar.inside(b.shape, event.x, event.y):
        return False
    b.pressed = bar.hit(b.shape, event.x, event.y) if b.k >= 1.0 else -1
    if not b.opening and b.faces:
        b.opening, b.last, b.left_at = True, time.monotonic(), None
        _cue(app)
        _keep_ticking(view, b)
    return True


def release(app, event) -> bool:
    """End of a press the bubble took: a click on the same portrait goes to its avatar."""
    view = getattr(app, "dungeon", None)
    b = getattr(view, "_avatar_bar", None)
    if b is None or b.pressed is None:
        return False
    pressed, b.pressed = b.pressed, None
    if pressed >= 0 and b.shape is not None and bar.hit(b.shape, event.x, event.y) == pressed:
        go(app, b.faces[pressed].aid)
    return True


def go(app, aid: str) -> str | None:
    """Glide the camera to ``aid``'s room and light it; the room, or None when it has none on the map."""
    from cli_avatars.app import dungeon_nav
    from cli_avatars.app.room_glow import glow_for

    book = getattr(app, "places", None)
    room = bar.target(*_rooms(book, aid))
    if room is None or not dungeon_nav.jump(app, room):
        return None
    glow_for(book).frame(room, time.time())
    return room


def _rooms(book, aid: str) -> tuple:
    """The room ``aid`` walks to, the one under its feet, its home room (each None when unknown)."""
    from cli_avatars.app.inside_roster import hall

    try:
        h = hall(book)
        plan = h.plan()
        if plan is None:
            return None, None, None
        feet = h._feet.get(aid)
        heading = h._sent.get(aid) if aid in h._trips else None
        return heading, plan.room_at(*feet) if feet is not None else None, h.room_of(aid)
    except Exception:
        return None, None, None


def _keep_ticking(view, b: Bar) -> None:
    if b.ticking or not _moving(b):
        return
    b.ticking = True
    view.scene.after(TICK_MS, lambda: _tick(view))


def _moving(b: Bar) -> bool:
    return (b.opening and b.k < 1.0) or (not b.opening and b.k > 0.0) or b.left_at is not None


def _tick(view) -> None:
    b = bar_for(view)
    b.ticking = False
    try:
        _draw(view, b)
    except Exception:
        return
    _keep_ticking(view, b)


def _draw(view, b: Bar) -> None:
    scene = view.scene
    now = time.monotonic()
    if b.left_at is not None and now - b.left_at >= LEAVE_S:
        b.opening, b.left_at, b.lit = False, None, None
        _cursor(scene, False)
    if not b.faces:
        b.opening = False
    b.k = bar.ease(b.k, b.opening, min(0.1, now - b.last))
    b.last = now
    size = (int(scene.winfo_width()), int(scene.winfo_height()))
    if size[0] < 80 or size[1] < 80 or getattr(view, "_center", "dungeon") != "dungeon":
        return
    step = bar.step(bar.smooth(b.k))
    b.shape = shape = bar.shape(b.side, size, len(b.faces), step / bar.STEPS)
    if step < bar.STEPS:
        b.lit = None
    x0, y0, x1, y1 = shape.plate
    folded = step == 0
    key = ("plate", x1 - x0, y1 - y0) + ((len(b.faces), _needs(b.faces)) if folded else ())
    if b.plate is None or not scene.find_withtag(b.plate[0]):
        b.plate = [scene.create_image(x0, y0, image=_photo(scene, key), anchor="nw", tags=(TAG,)), key]
        b.items, b.tip = [], None
    elif b.plate[1] != key:
        scene.itemconfigure(b.plate[0], image=_photo(scene, key))
        b.plate[1] = key
    still.move(scene, b.plate[0], x0, y0)
    _faces(scene, b, shape)
    _tip(view, b, shape)
    still.lift(scene, TAG)


def _faces(scene, b: Bar, shape: bar.Shape) -> None:
    while len(b.items) > len(b.faces):
        scene.delete(b.items.pop()[0])
    for i, face in enumerate(b.faces):
        key = ("face", face.skin, face.status, face.clone, i == b.lit)
        shown = i < len(shape.circles)
        if i == len(b.items):
            item = scene.create_image(0, 0, image=_photo(scene, key), tags=(TAG,), state="hidden")
            b.items.append([item, key, False])
        row = b.items[i]
        if row[1] != key:
            scene.itemconfigure(row[0], image=_photo(scene, key))
            row[1] = key
        if shown:
            still.move(scene, row[0], *shape.circles[i])
        if row[2] != shown:
            scene.itemconfigure(row[0], state="normal" if shown else "hidden")
            row[2] = shown


def _tip(view, b: Bar, shape: bar.Shape) -> None:
    """The lit portrait's parchment (``room_tip``'s look) beside it, toward the floor."""
    scene = view.scene
    face = b.faces[b.lit] if b.lit is not None and b.lit < len(b.faces) else None
    if face is None:
        if b.tip is not None and b.tip[1] is not None:
            scene.itemconfigure(b.tip[0], state="hidden")
            b.tip[1] = None
        return
    if b.tip is not None and b.tip[1] is not None and b.tip[1][0] == face.aid and b.tip[1][2] == shape.circles[b.lit]:
        return
    room = face.task or bar.target(*_rooms(getattr(view.app, "places", None), face.aid)) or ""
    key = ("tip", tuple(bar.tip_lines(face, room)), face.status in bar.HELD)
    photo = _photo(scene, key)
    cx, cy = shape.circles[b.lit]
    w, h = _size(photo)
    off = bar.THICK // 2 + 8
    x, y = {"right": (cx - off - w, cy - h // 2), "left": (cx + off, cy - h // 2),
            "top": (cx - w // 2, cy + off), "bottom": (cx - w // 2, cy - off - h)}[shape.side]
    x, y = max(0, min(x, scene.winfo_width() - w)), max(0, min(y, scene.winfo_height() - h))
    if b.tip is None:
        b.tip = [scene.create_image(x, y, image=photo, anchor="nw", tags=(TAG,), state="disabled"), None]
    else:
        scene.itemconfigure(b.tip[0], image=photo, state="disabled")
        still.move(scene, b.tip[0], x, y)
    b.tip[1] = (face.aid, key, shape.circles[b.lit])


def _size(photo) -> tuple[int, int]:
    try:
        return int(photo.width()), int(photo.height())
    except Exception:
        return 0, 0


def _needs(faces) -> bool:
    return any(f.status in bar.HELD for f in faces)


def _photo(scene, key):
    photos = scene.__dict__.setdefault("_avatar_bar_photos", {})
    if key not in photos:
        from PIL import ImageTk

        from cli_avatars.app import avatar_bar_art as art

        if len(photos) > 256:
            photos.clear()
        if key[0] == "plate":
            image = art.plate(key[1], key[2], *key[3:])
        elif key[0] == "tip":
            from cli_avatars.app.room_tip import tip_image

            image = tip_image(list(key[1]), key[2], 2)
        else:
            image = art.portrait(_sprite(key[1]), key[2], key[3], key[4])
        photos[key] = ImageTk.PhotoImage(image, master=scene)
    return photos[key]


def _sprite(skin: str):
    from cli_avatars.sprites.registry import REGISTRY

    if REGISTRY is None or not hasattr(REGISTRY, "get_image"):
        return None
    base, sep, tail = skin.rpartition("_h")
    name = base if sep and tail.isdigit() and not REGISTRY.has(skin) else skin
    try:
        return REGISTRY.get_image(name, "idle", 0)
    except Exception:
        return None


def _cursor(scene, hand: bool) -> None:
    try:
        scene.configure(cursor="hand2" if hand else "")
    except Exception:
        return


def _cue(app) -> None:
    from cli_avatars.app import chime_cues

    chime_cues.cue(app, "bubble")


def sound() -> np.ndarray:
    """A soft glass bubble: a short sine rising a sixth, a faint high glint after it."""
    n = int(RATE * 0.16)
    t = np.arange(n) / RATE
    pitch = 520.0 + 360.0 * np.minimum(1.0, t / 0.05)
    blup = np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.minimum(1.0, t / 0.004) * np.exp(-t * 34) * 0.55
    glint = np.sin(2 * np.pi * 1760.0 * t) * np.exp(-np.maximum(0.0, t - 0.035) * 60) * (t > 0.035) * 0.12
    return (blup + glint).astype(np.float32)


def choose(app, side: str) -> None:
    """Move the bubble to ``side`` now and remember it."""
    from cli_avatars.app.config_file import save_config_with

    app.config = bar.with_side(getattr(app, "config", {}) or {}, side)
    path = getattr(app, "_config_path", None)
    if path is not None:
        save_config_with(path, lambda parsed: bar.with_side(parsed, side))


def mount(app, parent):
    """The row in Settings, Display tab."""
    import tkinter as tk

    import text_fonts as fonts

    bg, fg, sel, font = "#0d0d1a", "#aaccff", "#223366", fonts.face(9)
    var = tk.StringVar(parent, LABELS[bar.side_of(getattr(app, "config", {}) or {})])
    by_label = {label: key for key, label in LABELS.items()}
    var.trace_add("write", lambda *_a: choose(app, by_label.get(var.get(), bar.DEFAULT)))
    row = tk.Frame(parent, bg=bg, pady=3)
    row.pack(fill="x", padx=12)
    tk.Label(row, text="Avatar bar", bg=bg, fg=fg, font=font, width=18, anchor="w").pack(side="left")
    menu = tk.OptionMenu(row, var, *LABELS.values())
    menu.config(bg=sel, fg=fg, activebackground="#334477", activeforeground="white", font=font,
                highlightthickness=0, bd=0)
    menu["menu"].config(bg=sel, fg=fg, font=font)
    menu.pack(side="left")
    return var
