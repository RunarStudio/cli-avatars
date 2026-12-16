"""EDGE-GLOW: a soft blue glow on the Dungeon view's edge toward each avatar out of view; green/blue while it needs you.

``dungeon_nav.paint`` calls ``paint`` each frame (never while minimized). Glows closer than ``MERGE`` px on one edge
are one. Each glow is one canvas image, made once and written only on a change; with every avatar in view there is
none. A click on a glow glides the camera to its avatar.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from cli_avatars.app import still
from cli_avatars.app.throne_px import BAYER

TAG = "edge-glow"
MERGE = 96
CORNER = 40
LENGTH, DEPTH, PIXEL = 96, 40, 2
BLUE, GREEN = np.array((84, 156, 255), np.float32), np.array((96, 232, 150), np.float32)
PERIOD_S, STEPS = 2.4, 6
ANCHOR = {"top": "n", "bottom": "s", "left": "w", "right": "e"}


@dataclass(frozen=True)
class Glow:
    side: str
    x: int
    y: int
    needs: bool
    ids: tuple[str, ...]
    goal: tuple[float, float]


def outside(box, size) -> bool:
    """True when ``box`` (left, top, right, bottom) lies wholly outside a ``size`` view."""
    return box[2] <= 0 or box[3] <= 0 or box[0] >= size[0] or box[1] >= size[1]


def edge_point(x: float, y: float, size) -> tuple[str, int, int]:
    """Side and point where the ray from the view centre to ``(x, y)`` leaves the view, kept off the corners."""
    w, h = size
    dx, dy = x - w / 2.0, y - h / 2.0
    tx = (w / 2.0) / abs(dx) if dx else math.inf
    ty = (h / 2.0) / abs(dy) if dy else math.inf
    if tx <= ty:
        along = _keep(h / 2.0 + dy * tx, h)
        return ("right", w, along) if dx > 0 else ("left", 0, along)
    along = _keep(w / 2.0 + dx * ty, w)
    return ("bottom", along, h) if dy > 0 else ("top", along, 0)


def _keep(v: float, span: int) -> int:
    return int(round(min(max(v, CORNER), span - CORNER))) if span > 2 * CORNER else span // 2


def glows(boxes, size, needing=()) -> list[Glow]:
    """One glow per huddle of avatars out of view; ``boxes``: ``(aid, (l, t, r, b))``, ``needing``: ids needing you."""
    groups: list[list] = []
    for aid, box in boxes:
        if not outside(box, size):
            continue
        goal = ((box[0] + box[2]) / 2.0, (box[1] + box[3]) / 2.0)
        side, x, y = edge_point(*goal, size)
        group = next((g for g in groups if g[0] == side and abs(g[1] - x) + abs(g[2] - y) <= MERGE), None)
        if group is None:
            groups.append([side, x, y, [(aid, goal, x, y)]])
            continue
        group[3].append((aid, goal, x, y))
        group[1] = round(sum(m[2] for m in group[3]) / len(group[3]))
        group[2] = round(sum(m[3] for m in group[3]) / len(group[3]))
    need = set(needing)
    out = []
    for side, x, y, members in groups:
        members.sort(key=lambda m: (m[0] not in need, m[0]))
        out.append(Glow(side, x, y, any(m[0] in need for m in members), tuple(m[0] for m in members), members[0][1]))
    return sorted(out, key=lambda g: (g.side, g.x, g.y))


def step(now: float) -> int:
    """Blend step of a needing glow, 0 (blue) to ``STEPS`` (green), one slow breath per ``PERIOD_S``."""
    return round((1.0 - math.cos(2.0 * math.pi * (now % PERIOD_S) / PERIOD_S)) / 2.0 * STEPS)


def art(side: str, blend: int) -> np.ndarray:
    """RGBA pixels of a glow on ``side``: its edge half, dithered soft light, a small chevron pointing out."""
    n, d = LENGTH // PIXEL, DEPTH // PIXEL
    yy, xx = np.mgrid[0:d, 0:2 * n]
    u, v = (xx + 0.5 - n) / n, (yy + 0.5) / d
    fall = np.clip(1.0 - np.hypot(u, v), 0.0, 1.0)
    dither = np.array(BAYER, np.float32)[(yy & 3) * 4 + (xx & 3)] / 16.0
    level = np.floor(fall ** 1.4 * 5.0 + dither) / 5.0
    colour = BLUE + (GREEN - BLUE) * (blend / STEPS)
    out = np.zeros((d, 2 * n, 4), np.float32)
    out[..., :3] = np.clip(colour * (0.7 + 0.5 * level[..., None]), 0, 255)
    out[..., 3] = 220.0 * level
    tip = np.clip(colour * 0.35 + 170.0, 0, 255)
    for row, half in ((2, 0), (3, 1), (4, 2)):
        for col in {n - 1 - half, n + half}:
            out[row, col, :3], out[row, col, 3] = tip, 235.0
    px = np.repeat(np.repeat(out.astype(np.uint8), PIXEL, 0), PIXEL, 1)
    turn = {"top": px, "bottom": px[::-1], "left": px.transpose(1, 0, 2), "right": px.transpose(1, 0, 2)[:, ::-1]}
    return np.ascontiguousarray(turn[side])


def paint(book) -> None:
    """This frame's glows on the floor canvas."""
    view = getattr(book.app, "dungeon", None)
    scene = getattr(view, "scene", None)
    if scene is None:
        return
    try:
        size = (int(scene.winfo_width()), int(scene.winfo_height()))
        found = glows(_boxes(book), size, _needing(book)) if size[0] > 2 and size[1] > 2 else []
        _show(view, found, getattr(book, "_now", None) or 0.0)
    except Exception:
        return


def _boxes(book):
    from cli_avatars.model.place import INSIDE

    inside = getattr(book.app, "_inside", {}) or {}
    for aid, actor in sorted(getattr(book, "_actors", {}).items()):
        av = inside.get(aid)
        if av is not None and actor.where == INSIDE and aid not in getattr(book, "_cross", ()):
            yield aid, (av.x, av.y, av.x + av.aw, av.y + av.ah)


def _needing(book) -> set[str]:
    from cli_avatars.app.you_view import needs

    inside = getattr(book.app, "_inside", {}) or {}
    blocked = {aid for aid, av in inside.items() if getattr(getattr(av, "agent", None), "status", "") == "blocked"}
    return set(needs(book)) | blocked


def _show(view, found: list[Glow], now: float) -> None:
    scene = view.scene
    items = scene.__dict__.setdefault("_edge_glow", [])
    while len(items) > len(found):
        scene.delete(items.pop()[0])
    if not found:
        return
    blend = step(now)
    for index, glow in enumerate(found):
        key = (glow.side, blend if glow.needs else 0)
        if index == len(items):
            item = scene.create_image(glow.x, glow.y, image=_photo(scene, key), anchor=ANCHOR[glow.side], tags=(TAG,))
            items.append([item, key, glow.side, glow])
            if not scene.__dict__.get("_edge_glow_bound"):  # a piece with its own click for ``you_view``
                scene._edge_glow_bound = scene.tag_bind(TAG, "<Button-1>", lambda _event: None)
            continue
        row = items[index]
        if row[1] != key:
            scene.itemconfigure(row[0], image=_photo(scene, key))
        if row[2] != glow.side:
            scene.itemconfigure(row[0], anchor=ANCHOR[glow.side])
        still.move(scene, row[0], glow.x, glow.y)
        row[1:] = [key, glow.side, glow]
    still.lift(scene, TAG)


def _photo(scene, key):
    photos = scene.__dict__.setdefault("_edge_glow_photos", {})
    if key not in photos:
        from PIL import Image, ImageTk

        photos[key] = ImageTk.PhotoImage(Image.fromarray(art(*key), "RGBA"), master=scene)
    return photos[key]


def click(view, x: float, y: float) -> bool:
    """A click on a glow (``dungeon_nav.release``): glide so its first avatar, a needing one first, is centred."""
    from cli_avatars.app import dungeon_nav

    scene = getattr(view, "scene", None)
    camera, painter = getattr(scene, "_camera", None), getattr(scene, "_rooms_painter", None)
    if camera is None or painter is None:
        return False
    for item, _key, _side, glow in scene.__dict__.get("_edge_glow", []):
        box = scene.bbox(item)
        if box and box[0] <= x <= box[2] and box[1] <= y <= box[3]:
            camera.glide((glow.goal[0] - painter._center[0], glow.goal[1] - painter._center[1]))
            dungeon_nav.refresh(view)
            return True
    return False
