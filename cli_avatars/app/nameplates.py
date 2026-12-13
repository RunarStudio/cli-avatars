"""Nameplate boxes for the Dungeon floor.

The sprite draws whatever box this seats. A plate keeps one offset above its
sprite, so it follows a walking avatar; a stander's never jumps when a neighbour passes.
"""

from __future__ import annotations

import text_fonts as fonts

FULL, NAME, HIDDEN = 0, 1, 2  # the whole plate, its name line, none
CALM = 10  # frames with room for every whole plate before the status lines come back
HUDDLE = 72  # px between heads sharing one "+N" chip
MORE, MORE_INK = "plate-more", "#ffcc66"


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
    each other, from the HUD boxes in ``avoid`` and from the other avatars standing still. A plate with no clear spot
    hides and is counted on a "+N" chip; while any hides, every plate is its name alone.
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
            text = getattr(av, "plate_full", av.plate_text)()
            sizes = (plate_pixels(scene, text), plate_pixels(scene, text.split("\n")[0]))
        except Exception:
            av._label_box = None
            continue
        if av is dragging:
            # The sprite paints at int(x), int(y): anchor there too, or the offset flips by a pixel.
            width, height = sizes[FULL]
            spot = _pick([(int(x) + int(av.aw) // 2 - width // 2, int(y) - 4 - height)], width, height, bounds, [])
            av._plate_mode, av._label_box = FULL, (*spot, width, height)
            continue
        at = (int(x), int(y))
        av._plate_rest = getattr(av, "_plate_rest", 0) + 1 if getattr(av, "_plate_at", None) == at else 0
        av._plate_at = at
        rows.append((av, at, sizes, y + av.ah))
    rows.sort(key=lambda row: (-row[0]._plate_rest, -row[3]))
    still = {id(av): body(at[0], at[1], int(av.aw), int(av.ah)) for av, at, *_ in rows if av._plate_rest}
    placed = _seat(rows, (FULL, NAME), bounds, avoid, still)
    calm = getattr(scene, "_plates_calm", CALM)
    calm = 0 if any(mode == HIDDEN for mode, _ in placed.values()) else calm + 1 if type(calm) is int else CALM
    if calm < CALM:
        placed = _seat(rows, (NAME,), bounds, avoid, still)
    try:
        scene._plates_calm = calm
    except Exception:
        pass
    hidden = []
    for av, at, sizes, _ in rows:
        mode, box = placed[id(av)]
        av._plate_mode = mode
        if mode == HIDDEN:
            av._plate_off, av._label_box = None, None
            hidden.append((at[0] + int(av.aw) // 2, at[1]))
            continue
        left, top = _home(av, at, sizes[mode])
        av._plate_off = (mode, box[0] - left, box[1] - top)
        av._label_box = (box[0], box[1], *sizes[mode])
    _chips(scene, hidden, bounds, [*avoid, *still.values(), *(box for _, box in placed.values() if box)])


def body(x: int, y: int, width: int, height: int) -> tuple[int, int, int, int]:
    """The part of a sprite cell its figure fills: the middle three fifths, from a fifth down."""
    return (x + width // 5, y + height // 5, x + width - width // 5, y + height)


def _home(av, at, size) -> tuple[int, int]:
    """Top-left of a plate of ``size`` centred above the head."""
    return at[0] + int(av.aw) // 2 - size[0] // 2, at[1] - 4 - size[1]


def _seat(rows, modes, bounds, avoid, still) -> dict[int, tuple[int, tuple | None]]:
    """Each row's ``(mode, box)``: its kept spot while clear, else the first clear one, home again once home is clear."""
    placed: dict[int, tuple[int, tuple | None]] = {}

    def taken(av):
        return [*avoid, *(b for k, b in still.items() if k != id(av)),
                *(b for k, (_, b) in placed.items() if k != id(av) and b)]

    later = []
    for row in rows:
        av, at, sizes, _ = row
        kept = getattr(av, "_plate_off", None)
        box = None
        if kept is not None and kept[0] in modes:
            left, top = _home(av, at, sizes[kept[0]])
            box = _box(left + kept[1], top + kept[2], *sizes[kept[0]], bounds)
        if box is not None and not _hits(box, taken(av)):
            placed[id(av)] = (kept[0], box)
        else:
            later.append(row)
    for av, at, sizes, feet in later:
        tries = [(mode, _options(*_home(av, at, sizes[mode]), *sizes[mode], at[1] + int(av.ah)), *sizes[mode])
                 for mode in modes]
        placed[id(av)] = fit(tries, bounds, taken(av))
    for av, at, sizes, _ in rows:
        home = _box(*_home(av, at, sizes[modes[0]]), *sizes[modes[0]], bounds)
        if placed[id(av)] != (modes[0], home) and not _hits(home, taken(av)):
            placed[id(av)] = (modes[0], home)
    return placed


def fit(tries, bounds, taken) -> tuple[int, tuple[int, int, int, int] | None]:
    """``(mode, box)`` of the first ``(mode, options, width, height)`` with a spot clear of ``taken``, else hidden."""
    for mode, options, width, height in tries:
        for left, top in options:
            box = _box(left, top, width, height, bounds)
            if not _hits(box, taken):
                return mode, box
    return HIDDEN, None


def _chips(scene, hidden, bounds, taken) -> None:
    """One "+N" chip per huddle of hidden plates, above its first head; written only on a change."""
    huddles: list[list] = []
    for x, y in hidden:
        near = next((h for h in huddles if abs(h[0][0] - x) <= HUDDLE and abs(h[0][1] - y) <= HUDDLE), None)
        if near is None:
            huddles.append([(x, y)])
        else:
            near.append((x, y))
    items = getattr(scene, "_plate_more", None)
    if not isinstance(items, list):
        if not huddles:
            return
        items = scene._plate_more = []
    want = []
    for huddle in huddles:
        text = f"+{len(huddle)}"
        width, height = plate_pixels(scene, text)
        x, y = huddle[0]
        left, top = _pick(_options(x - width // 2, y - 4 - height, width, height, y + 44), width, height, bounds, taken)
        taken = [*taken, (left, top, left + width, top + height)]
        want.append((left + width // 2, top + height // 2, text))
    while len(items) > len(want):
        scene.delete(items.pop()[0])
    for index, key in enumerate(want):
        if index == len(items):
            items.append([scene.create_text(key[0], key[1], text=key[2], fill=MORE_INK, font="DungeonF7b",
                                            tags=(MORE,)), key])
        elif items[index][1] != key:
            scene.coords(items[index][0], key[0], key[1])
            scene.itemconfigure(items[index][0], text=key[2])
            items[index][1] = key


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
