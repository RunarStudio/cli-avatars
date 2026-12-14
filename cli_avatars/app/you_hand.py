"""YOU-ON-MAP.2/.3 on the Dungeon floor: drag your avatar to where it should walk, and its Skin menu.

A press on your avatar that turns into a drag shows where it would go: a gold ring under the pointer and a dotted
line from its feet, red where it cannot stand. The release walks it there through the doors (``YouView.go``), or to
the object it was dropped next to (``use``). A press that stays a click is the old select. With the
map editor on nothing here answers: the editor's drag wins. The right-click menu of your avatar gets ``Skin``.
"""

from __future__ import annotations

from cli_avatars.app import map_editor_view, room_objs, room_objs_view, you_skin
from cli_avatars.app.av_roster import USER_ID

GHOST = "you-drag"
GOLD, RED = "#ffcf4a", "#ff5a4a"


def _view(app):
    from cli_avatars.app import you_view

    book = you_view._book(app)
    return you_view.view_for(book) if book is not None else None


def click(app, event) -> bool:
    obj = room_objs_view.at(app, event.x, event.y)
    return obj is not None and use(app, obj)


def use(app, obj) -> bool:
    """Your avatar walks to ``obj`` and uses it on arrival; a second click on the chair it sits on stands it up."""
    from cli_avatars.app import you_view
    from cli_avatars.app.inside_roster import hall as hall_of
    from cli_avatars.app.room_objs_view import view_for

    book = app.places
    view, you, hall = view_for(book), you_view.view_for(book), hall_of(book)
    now = you._now
    if obj.kind == room_objs.CHAIR and view.plays.using(USER_ID) == obj.oid:
        view.plays.stop(USER_ID, now)
        return True
    if view.plays.user(obj.oid) not in (None, USER_ID) or not you.go(obj.room, obj.spots[0]):
        return False
    trip = hall._trips.get(USER_ID)
    return view.plays.start(obj, USER_ID, now, trip[2] if trip else now, hold=obj.kind == room_objs.CHAIR)


def press(app, event) -> bool:
    """Arm the drag when the press is on your avatar; the press goes on as before."""
    view = _view(app)
    box = view._box if view is not None else None
    app._you_drag = bool(box is not None and not map_editor_view.on(app)
                         and box[0] <= event.x <= box[2] and box[1] <= event.y <= box[3])
    return app._you_drag


def goal(app, x: float, y: float):
    """What a drop at canvas ``(x, y)`` does: ``("use", obj)``, ``("walk", (room, feet))`` or None."""
    view = _view(app)
    if view is None:
        return None
    scene = view.book._scene()
    painter = getattr(scene, "_rooms_painter", None)
    tile = painter.to_tile(x, y) if painter is not None else None
    objs = room_objs_view.view_for(view.book).objs
    obj = (room_objs.near(objs, tile) if tile is not None else None) or room_objs_view.at(app, x, y)
    if obj is not None:
        return "use", obj
    found = view.target(x, y)
    return ("walk", found) if found is not None else None


def drag(app, event) -> bool:
    """True while the drag is your avatar's: the camera does not pan."""
    if not getattr(app, "_you_drag", False):
        return False
    if app._gesture.move(event.x, event.y):
        _ghost(app, event.x, event.y)
    return True


def release(app, event) -> bool:
    """A drag ends: walk there. False for a click (the select) or when nothing was armed."""
    armed, app._you_drag = getattr(app, "_you_drag", False), False
    if not armed or not app._gesture.dragged:
        return False
    from cli_avatars.app import dungeon_nav

    dungeon_nav.release(app, app._gesture.release())
    app._press_inside = None
    view = _view(app)
    view.book._scene().delete(GHOST)
    found = goal(app, event.x, event.y)
    if found is not None and found[0] == "use":
        use(app, found[1])
    elif found is not None:
        view.go(*found[1])
    return True


def _ghost(app, x: float, y: float) -> None:
    view = _view(app)
    scene = view.book._scene()
    painter = scene._rooms_painter
    scene.delete(GHOST)
    found = goal(app, x, y)
    colour = GOLD if found is not None else RED
    if found is not None:
        x, y = painter.to_canvas(*(found[1].spots[0] if found[0] == "use" else found[1][1]))
    s = max(1, int(painter._scale))
    feet = painter.to_canvas(*view._hall._feet.get(USER_ID, view.feet))
    scene.create_line(*feet, x, y, fill=colour, width=max(1, s - 1), dash=(4, 4), tags=(GHOST,))
    scene.create_oval(x - 13 * s, y - 5.5 * s, x + 13 * s, y + 5.5 * s, outline=colour, width=max(2, s), tags=(GHOST,))


def skin_menu(app, menu):
    """Add ``Skin`` to your avatar's menu: the keeper and the skins list, the worn one marked."""
    import tkinter as tk

    view = _view(app)
    if view is None:
        return None
    skins = tk.Menu(menu, tearoff=0)
    picked = tk.StringVar(menu, value=view.skin or you_skin.KEEPER)
    skins._picked = picked
    for name in you_skin.skins():
        label = "Keeper (original)" if name == you_skin.KEEPER else name.replace("_", " ").title()
        skins.add_radiobutton(label=label, value=name, variable=picked, command=lambda n=name: wear(app, n))
    menu.add_cascade(label="Skin", menu=skins)
    return skins


def wear(app, name: str) -> None:
    from cli_avatars.app import cues

    view = _view(app)
    if view is not None and name in you_skin.skins():
        view.set_skin(name)
        cues.play(app, "shimmer")
