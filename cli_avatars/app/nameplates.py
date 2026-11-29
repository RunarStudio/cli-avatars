"""Nameplate boxes for the Dungeon floor.

The sprite draws whatever box this seats. A plate keeps one offset above its
sprite, so it follows a walking avatar; a stander's never jumps when a neighbour passes.
"""

from __future__ import annotations

import text_fonts as fonts


def plate_pixels(scene, text: str) -> tuple[int, int]:
    """Measured nameplate size. The 7 pt bold text face, the same one the sprite draws."""

    font = getattr(scene, "_plate_font", None)
    if font is None:
        font = fonts.tk_font(scene, 7, "bold")
        try:
            scene._plate_font = font
        except Exception:
            pass
    lines = text.split("\n") or [""]
    width = max(int(font.measure(line or " ")) for line in lines)
    height = int(font.metrics("linespace")) * len(lines)
    # measure is a little short of the bold ink create_text draws.
    return max(1, width + 6), max(1, height + 2)


def scene_bounds(scene) -> tuple[int, int, int, int] | None:
    try:
        width = int(scene.winfo_width())
        height = int(scene.winfo_height())
    except Exception:
        return None
    if width < 2 or height < 2:
        return None
    return (0, 0, width, height)


def seat_inside(scene, settled, spots, inside, dragging, avoid=()) -> None:
    """Seat each inside nameplate above its sprite, kept on the floor.

    WALKPLATES: one picker for standing and walking plates. A plate keeps its last spot while that stays clear, else
    picks the nearest clear one, and goes home above the head once home is clear. Avatars longest at rest go first
    (then front first), so a walker's plate moves off a stander's, never the other way. Plates keep a 1 px gap from
    each other and from the HUD boxes in ``avoid``.
    """
    bounds = scene_bounds(scene)
    rows = []
    for index, aid in enumerate(settled):
        av = inside.get(aid)
        if av is None:
            continue
        if av is dragging:
            x, y = av.x, av.y
        else:
            center = spots.get(aid) if isinstance(spots, dict) else spots[index]
            if center is None:
                center = (0.0, 0.0)
            x = center[0] - av.aw / 2.0
            y = center[1] - av.ah / 2.0
        try:
            text = av.plate_text()
            width, height = plate_pixels(scene, text)
        except Exception:
            av._label_box = None
            continue
        # The sprite paints at int(x), int(y): anchor there too, or the offset flips by a pixel.
        left = int(x) + int(av.aw) // 2 - width // 2
        top = int(y) - 4 - height
        if av is dragging:
            av._label_box = (*_pick([(left, top)], width, height, bounds, []), width, height)
            continue
        at = (int(x), int(y))
        av._plate_rest = getattr(av, "_plate_rest", 0) + 1 if getattr(av, "_plate_at", None) == at else 0
        av._plate_at = at
        rows.append((av, left, top, width, height, int(y) + int(av.ah), y + av.ah))
    rows.sort(key=lambda row: (-row[0]._plate_rest, -row[6]))
    placed: dict[int, tuple[int, int, int, int]] = {}
    later = []
    for row in rows:
        av, left, top, width, height = row[:5]
        kept = getattr(av, "_plate_off", None)
        box = None if kept is None else _box(left + kept[0], top + kept[1], width, height, bounds)
        if box is not None and not _hits(box, [*avoid, *placed.values()]):
            placed[id(av)] = box
        else:
            later.append(row)
    for av, left, top, width, height, feet, _ in later:
        spot = _pick(_options(left, top, width, height, feet), width, height, bounds, [*avoid, *placed.values()])
        placed[id(av)] = (*spot, spot[0] + width, spot[1] + height)
    for av, left, top, width, height, *_ in rows:
        home = _box(left, top, width, height, bounds)
        if placed[id(av)] != home and not _hits(home, [*avoid, *(b for k, b in placed.items() if k != id(av))]):
            placed[id(av)] = home
        box = placed[id(av)]
        av._plate_off = (box[0] - left, box[1] - top)
        av._label_box = (box[0], box[1], width, height)


def _options(left: int, top: int, width: int, height: int, feet: int) -> list[tuple[int, int]]:
    """Where a plate may go, nearest its head first: above, a row higher, under the feet, beside, higher still."""
    step = height + 2
    half = width // 2 + 2
    return [(left, top), (left, top - step), (left, feet + 2), (left - half, top), (left + half, top),
            (left, top - 2 * step), (left - half, top - step), (left + half, top - step), (left, top - 3 * step)]


def _pick(options, width: int, height: int, bounds, taken) -> tuple[int, int]:
    """The first option clear of ``taken`` boxes, else the one overlapping least; kept on the floor."""
    best = None
    for left, top in options:
        box = _box(left, top, width, height, bounds)
        hit = _hits(box, taken)
        if hit == 0:
            return box[0], box[1]
        if best is None or hit < best[0]:
            best = (hit, box[0], box[1])
    return best[1], best[2]


def _box(left: int, top: int, width: int, height: int, bounds) -> tuple[int, int, int, int]:
    """The plate box at ``left, top``, kept on the floor."""
    if bounds is not None:
        left = max(0, min(left, bounds[2] - width))
        top = max(0, min(top, bounds[3] - height))
    return (left, top, left + width, top + height)


def _hits(box, taken) -> int:
    return sum(_area(box, other) for other in taken)


def _area(a, b) -> int:
    """Overlap of ``a`` grown by 1 px with ``b``: touching boxes count, so plates keep a 1 px gap."""
    w = min(a[2] + 1, b[2]) - max(a[0] - 1, b[0])
    h = min(a[3] + 1, b[3]) - max(a[1] - 1, b[1])
    return w * h if w > 0 and h > 0 else 0
