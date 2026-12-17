"""DUNGEON-MAP.6: the map editor on the Dungeon floor (vault mode).

One toggle: the ⋯ menu's "Map editor" or the kit button left of the map control. On, a drag on a project or task
room shows a ghost where it would land (gold, red where it may not stand) and a drop writes it (``map_editor``);
the map lays itself again, corridors and all. A right-click on a room puts it back where the placer would; the
undo and reset buttons sit by the toggle. Esc or the toggle leaves. Off, every press goes where it went before.
"""

from __future__ import annotations

import time

from cli_avatars.app import still
from cli_avatars.app.nav_widget import BTN, MARGIN, PAD, PX, button_image, widget_for

TAG = "map-edit"
GHOST = "map-edit-ghost"
GOLD, RED, INK, STONE, RIM = "#ffcf4a", "#ff5a4a", "#e8e6f4", "#16121e", "#6a5432"
GAP = 6
NOTE_S = 5.0
REST_MS = 120
HINT = "Map editor · drag a room · right-click: auto place · Esc: done"


def editor_for(app):
    """The app's editor, made on first use; None outside vault mode (``ui.mvp``'s map is in it)."""
    found = getattr(app, "_map_editor", None)
    if found is None:
        from cli_avatars.app import map_editor, tiers

        rooms = getattr(app, "_session_rooms", None)
        root = tiers.vault_root(getattr(app, "config", None)) or getattr(rooms, "_vault", None)
        found = app._map_editor = map_editor.Editor(root) if root is not None else False
    return found or None


def on(app) -> bool:
    editor = getattr(app, "_map_editor", None)
    return bool(editor and editor.on)


def toggle(app, state: bool | None = None) -> bool:
    editor = editor_for(app)
    if editor is None:
        return False
    editor.toggle(state)
    var = getattr(getattr(app, "dungeon", None), "_edit_var", None)
    if var is not None:
        var.set(editor.on)
    _note(app, HINT if editor.on else "", GOLD)
    if _scene(app) is not None:
        _scene(app).delete(GHOST)
    paint(app)
    return editor.on


def escape(app) -> bool:
    if not on(app):
        return False
    toggle(app, False)
    return True


def press(app, event) -> bool:
    """The press is the editor's: a button by the map control, or a room while on."""
    button = _button_at(app, event.x, event.y)
    if button is not None:
        app._map_press = "button"
        {"edit": lambda: toggle(app), "undo": lambda: _write(app, editor_for(app).undo),
         "reset": lambda: _write(app, editor_for(app).reset_layout)}[button]()
        return True
    tile = _tile(app, event)
    if not on(app) or tile is None or not app._map_editor.press(*tile):
        return False
    app._map_press = "room"
    scene = _scene(app)
    try:
        scene.focus_set()
        scene.configure(cursor="fleur")
    except Exception:
        pass
    return True


def drag(app, event) -> bool:
    if getattr(app, "_map_press", None) is None:
        return False
    tile = _tile(app, event)
    editor = app._map_editor
    if app._map_press == "room" and tile is not None:
        before = editor.ghost
        editor.move(*tile)
        if editor.ghost is before:
            return True
        _show(app)
        scene = _scene(app)
        if getattr(app, "_map_check", None):
            scene.after_cancel(app._map_check)
        app._map_check = scene.after(REST_MS, lambda: _rest(app))
    return True


def _rest(app) -> None:
    """The pointer rests: the whole check, then the ghost again."""
    app._map_check = None
    if getattr(app, "_map_press", None) == "room":
        app._map_editor.check()
        _show(app)


def _show(app) -> None:
    _ghost(app)
    _note(app, _plain(app, app._map_editor.why) or HINT, RED if app._map_editor.why else GOLD)
    paint(app)


def release(app, _event=None) -> bool:
    kind = getattr(app, "_map_press", None)
    app._map_press = None
    if kind is None:
        return False
    if kind == "room":
        scene = _scene(app)
        if getattr(app, "_map_check", None):
            scene.after_cancel(app._map_check)
            app._map_check = None
        scene.delete(GHOST)
        scene.configure(cursor="")
        _write(app, app._map_editor.drop)
    return True


def right(app, event) -> bool:
    """On: the room under the pointer offers its way back to the placer, with undo and reset."""
    if not on(app):
        return False
    import tkinter as tk

    tile = _tile(app, event)
    rid = app._map_editor.room_at(*tile) if tile is not None else None

    editor = app._map_editor
    menu = tk.Menu(_scene(app), tearoff=0, bg="#111018", fg=INK)
    if rid is not None:
        menu.add_command(label="Back to auto place", command=lambda: _write(app, lambda: editor.reset_room(rid)))
    menu.add_command(label="Undo last change", command=lambda: _write(app, editor.undo),
                     state="normal" if editor.can_undo else "disabled")
    menu.add_command(label="Reset layout", command=lambda: _write(app, editor.reset_layout))
    menu.add_command(label="Leave the editor", command=lambda: toggle(app, False))
    menu.tk_popup(event.x_root, event.y_root)
    return True


def paint(app) -> None:
    """The toggle by the map control (undo and reset beside it while on) and the editor's note above them."""
    scene = _scene(app)
    if scene is None or editor_for(app) is None:
        return
    nav = widget_for(app.dungeon)
    if not nav.rects:
        return
    right_x, bottom = min(r[0] for r in nav.rects.values()) - PAD - GAP, int(scene.winfo_height()) - MARGIN
    names = ("reset", "undo", "edit") if on(app) else ("edit",)
    photos = getattr(app, "_map_edit_photos", None)
    if photos is None:
        from PIL import ImageTk

        photos = app._map_edit_photos = {n: ImageTk.PhotoImage(button_image(n), master=scene)
                                         for n in ("reset", "undo", "edit")}
    size = BTN * PX
    rects, items = {}, getattr(app, "_map_edit_items", {})
    for n, name in enumerate(reversed(names)):
        left = right_x - (n + 1) * size - n * 3
        rects[name] = (left, bottom - size, left + size, bottom)
    for name in ("reset", "undo", "edit"):
        item = items.get(name)
        if item is None or not scene.find_withtag(item):
            item = items[name] = scene.create_image(0, 0, image=photos[name], anchor="nw", tags=(TAG,))
        if name in rects:
            still.move(scene, item, *rects[name][:2])
            scene.itemconfigure(item, state="normal")
        else:
            scene.itemconfigure(item, state="hidden")
    lit = items.get("lit")
    if lit is None or not scene.find_withtag(lit):
        lit = items["lit"] = scene.create_rectangle(0, 0, 1, 1, outline=GOLD, width=2, tags=(TAG,))
    scene.coords(lit, *rects["edit"])
    scene.itemconfigure(lit, state="normal" if on(app) else "hidden")
    text, colour, until = getattr(app, "_map_edit_note", ("", GOLD, 0.0))
    note = items.get("note")
    if note is None or not scene.find_withtag(note):
        note = items["note"] = scene.create_text(0, 0, anchor="se", font="DungeonTitle", tags=(TAG,))
    plate = items.get("plate")
    if plate is None or not scene.find_withtag(plate):
        plate = items["plate"] = scene.create_rectangle(0, 0, 1, 1, fill=STONE, outline=RIM, tags=(TAG,))
    shown = text if time.time() < until or (on(app) and text == HINT) else ""
    scene.coords(note, rects["edit"][2] - 6, rects["edit"][1] - 8)
    scene.itemconfigure(note, text=shown, fill=colour)
    box = scene.bbox(note)
    if shown and box:
        scene.coords(plate, box[0] - 6, box[1] - 3, box[2] + 6, box[3] + 3)
    scene.itemconfigure(plate, state="normal" if shown and box else "hidden")
    scene.tag_raise(note, plate)
    app._map_edit_items, app._map_edit_rects = items, rects
    still.lift(scene, TAG)


def _ghost(app) -> None:
    scene, painter = _scene(app), getattr(_scene(app), "_rooms_painter", None)
    scene.delete(GHOST)
    for (u, v, w, h), ok in app._map_editor.ghost if painter is not None else ():
        points = [painter.to_canvas(*p) for p in ((u, v), (u + w, v), (u + w, v + h), (u, v + h))]
        if None in points:
            continue
        colour = GOLD if ok else RED
        scene.create_polygon(*[c for p in points for c in p], outline=colour, width=2, fill=colour,
                             stipple="gray25", tags=(GHOST,))
    still.lift(scene, GHOST)


def _write(app, write) -> None:
    got = write()
    if got is None:
        return
    if got["ok"]:
        from cli_avatars.app.ops import reload_rooms

        reload_rooms(app)
        _note(app, HINT if on(app) else "", GOLD)
    else:
        _note(app, _plain(app, got["why"]), RED)
    paint(app)


def _plain(app, why: str) -> str:
    """``why`` with room ids as the titles the map shows."""
    for rid, room in sorted(app._map_editor.titles().items(), key=lambda row: -len(row[0])):
        why = why.replace(rid, room)
    return why


def _note(app, text: str, colour: str) -> None:
    app._map_edit_note = (text, colour, time.time() + NOTE_S)


def _button_at(app, x: float, y: float) -> str | None:
    view = getattr(app, "dungeon", None)
    if view is None or getattr(view, "_center", "dungeon") != "dungeon":
        return None
    for name, (left, top, right_x, bottom) in getattr(app, "_map_edit_rects", {}).items():
        if left <= x < right_x and top <= y < bottom:
            return name
    return None


def _tile(app, event):
    painter = getattr(_scene(app), "_rooms_painter", None)
    return painter.to_tile(event.x, event.y) if painter is not None else None


def _scene(app):
    return getattr(getattr(app, "dungeon", None), "scene", None)
