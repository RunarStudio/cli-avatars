"""LAYOUT.1: the splitter between the map and the right column: drag, collapse to the edge, double-click resets.

The column's width is the pointer's distance from the window body's own edge, so the column follows the
pointer. It used to be measured from the column's left edge, which lies right of its splitter: every drag
clamped it to its minimum and it stayed there. The width Daniel picks is kept apart from the shown one: a
narrow window shrinks the column so the map keeps room, a wide one gives the picked width back.
``ui/dungeon_window.json`` stores the picked width. LEFT-COL: there is no left column. T2765: motion events
coalesce to one width change per idle, and the map keeps its scale (it only moves) until the button is let go.
"""

from __future__ import annotations

from cli_avatars.app.dungeon_geom import DEFAULT_RIGHT, SCENE_MIN, fit_dock_widths

SASH_W = 6
LIMITS = {"right": (200, 720)}
DEFAULTS = {"right": DEFAULT_RIGHT}
COLLAPSE = 0.5
SCENE_SHARE = 0.4
_EDGE, _GRIP, _LIT = "#2a2436", "#6a5432", "#ffcf4a"


def prefs(view) -> dict:
    """The widths Daniel picked, per side."""
    found = getattr(view, "_dock_pref", None)
    if not isinstance(found, dict):
        found = view._dock_pref = dict(DEFAULTS)
    return found


def drag(view, frame, event, low: int, high: int) -> None:
    """Width from the body edge; under half the minimum the column collapses to its edge. The map only moves until
    the button is let go (``release``)."""
    scene = getattr(view, "scene", None)
    if scene is not None:
        scene._drag_hold = True
    body = frame.master
    width = int(body.winfo_rootx()) + int(body.winfo_width()) - int(event.x_root)
    if width < low * COLLAPSE:
        if view._right_open:
            view.set_right(False)
        return
    room = int(body.winfo_width()) - SASH_W - SCENE_MIN
    width = max(low, min(high, room, width))
    prefs(view)["right"] = width
    frame.configure(width=width)
    if not view._right_open:
        view.set_right(True)
    view._schedule_save()


def release(view) -> None:
    """End of a drag: the map is drawn again at the scale the new width gives."""
    from cli_avatars.app.dungeon_rooms import paint_rooms

    scene = getattr(view, "scene", None)
    if getattr(scene, "_drag_hold", False):
        scene._drag_hold = False
        paint_rooms(scene)


def reset(view, side: str) -> None:
    """Double-click on a splitter: the default width, column open."""
    prefs(view)[side] = DEFAULTS[side]
    if view._right_open:
        reflow(view)
    else:
        view.set_right(True)
    view._schedule_save()


def reflow(view) -> None:
    """Shown widths for the body's width now: the picked ones, shrunk while the map would get too little."""
    import tkinter as tk

    try:
        body_w = int(view._mid.master.winfo_width())
    except (tk.TclError, AttributeError):
        return
    if body_w < 2:
        return
    right_open = bool(getattr(view, "_right_open", True))
    scene_min = max(SCENE_MIN, int(body_w * SCENE_SHARE))
    _left, right = fit_dock_widths(body_w - SASH_W, 0, prefs(view)["right"], False, right_open, scene_min)
    if int(view._right.cget("width")) != right:
        view._right.configure(width=right)


def make(view, body, side: str):
    """One splitter: a thin stone edge with an ember grip, drawn in code."""
    import tkinter as tk

    sash = tk.Canvas(body, width=SASH_W, bg=_EDGE, highlightthickness=0, bd=0, cursor="sb_h_double_arrow")
    frame = view._right
    low, high = LIMITS[side]
    sash.bind("<B1-Motion>", lambda e: _queue(view, sash, lambda: view.drag_dock(frame, e, low, high)))
    sash.bind("<ButtonRelease-1>", lambda _e: (_apply(sash), release(view)))
    sash.bind("<Double-Button-1>", lambda _e: reset(view, side))
    sash.bind("<Configure>", lambda e: _grip(sash, e.height, _GRIP))
    sash.bind("<Enter>", lambda _e: _grip(sash, sash.winfo_height(), _LIT))
    sash.bind("<Leave>", lambda _e: _grip(sash, sash.winfo_height(), _GRIP))
    return sash


def _queue(view, sash, step) -> None:
    """Motion events coalesce: only the newest is applied, once Tk is idle, so the column reflows once per frame."""
    sash._step = step
    if getattr(sash, "_job", None) is None:
        sash._job = sash.after_idle(_apply, sash)


def _apply(sash) -> None:
    step, sash._step = getattr(sash, "_step", None), None
    job, sash._job = getattr(sash, "_job", None), None
    if job is not None:
        sash.after_cancel(job)
    if step is not None:
        step()


def _grip(sash, height: int, color: str) -> None:
    sash.delete("grip")
    mid = int(height) // 2
    for n in range(-3, 4):
        y = mid + n * 5
        sash.create_rectangle(2, y, 4, y + 2, fill=color, outline="", tags="grip")

