"""T2541: the vault's Atelier room dressed as ATELIER.1's backroom (``atelier_art``). No Tk.

``structure`` gives the kit part: the Throne atelier's floor mix, two-tier walls, wall torches, the shelves, crates,
flasks and the candle table. ``stamp_ateliers`` pastes the code-drawn part from ``atelier_pieces`` (teal rug, guest
desk, easel, plants, scroll basket, pinned sketches) flat into the composed rooms image, like ``throne_stamp``, so
avatars always stand over it and their labels stay clear.
"""

from __future__ import annotations

import numpy as np

from cli_avatars.app.room_skins import Skin, wall_items

TILE_HALF_W, TILE_HALF_H = 16, 8
_SKIN = Skin("atelier", "Atelier", "slab", "double", "plain", "arch", "amber", ())
_FLOOR = {"b01": "b01-losa", "b02": "b02-losa-clara", "b03": "b03-losa-oscura", "b04": "b04-losa-agrietada"}
# kit piece, tile inside the room
KIT = (("o16-estanteria", 0, 1), ("o30-estante-de-pociones", 0, 2), ("o30-estante-de-pociones", 0, 3),
       ("o16-estanteria", 0, 7), ("o27-caja-de-madera", 1, 7), ("o27-caja-de-madera", 2, 8),
       ("o28-frasco-rojo", 4, 7), ("o29-botella-azul", 5, 7), ("o14-mesa-con-vela", 10, 5),
       ("b24-antorcha-der", 2, 0), ("b24-antorcha-der", 9, 0), ("b23-antorcha-izq", 0, 5),
       ("b27-luz-ambar", 6, 3))
# code-drawn piece, (u, v, z) inside the room, back to front
PLACES = (("rug", (3.3, 3.5, 0.0)), ("sketches", (4.7, 0.3, 1.0)), ("sketch", (0.3, 5.9, 1.05)),
          ("plant", (1.9, 0.5, 0.0)), ("scrolls", (3.0, 0.4, 0.0)), ("desk", (5.0, 1.0, 0.0)),
          ("easel", (10.3, 0.8, 0.0)), ("plant", (10.1, 7.1, 0.0)))
_SPRITES: dict[str, object] = {}


def structure(w: int, h: int) -> list[dict]:
    """The kit items of a ``w`` x ``h`` Atelier."""
    from cli_avatars.app.throne_art import tile_key

    floor = [{"piece": _FLOOR[tile_key(u, v)], "at": [u, v]} for u in range(w) for v in range(h)]
    return floor + wall_items(_SKIN, w, h, {}) + [{"piece": p, "at": [u, v]} for p, u, v in KIT if u < w and v < h]


def _sprite(name: str):
    if name not in _SPRITES:
        from cli_avatars.app import atelier_pieces as ap
        from cli_avatars.app.throne_pieces import capture, rug
        from cli_avatars.app.throne_px import TH

        draw = {"rug": lambda b: rug(b, 0, 0, 0, 5.4, 2, False, ap.TEAL, "#3a86a0"),
                "sketches": lambda b: b.tex("u", 0, TH, 0, ap.sketches_bitmap()),
                "sketch": lambda b: b.tex("v", TH, 0, 0, ap.sketch_bitmap())}.get(name) or ap.PIECES[name]
        _SPRITES[name] = capture(draw)
    return _SPRITES[name]


def stamp_ateliers(image, layout: dict | None) -> int:
    """Paste the pieces into every Atelier room of ``layout``; the count of rooms stamped."""
    from PIL import Image

    left, top = image.info.get("origin", (0, 0))
    done = 0
    for room in (layout or {}).get("rooms") or []:
        origin = room.get("origin") if isinstance(room, dict) else None
        if not room or not room.get("atelier") or not isinstance(origin, list) or len(origin) != 2:
            continue
        for name, (u, v, z) in PLACES:
            s = _sprite(name)
            uu, vv = origin[0] + u, origin[1] + v
            x = round((uu - vv) * TILE_HALF_W) - left - s.ax
            y = round((uu + vv) * TILE_HALF_H - z * TILE_HALF_W) - top - s.ay
            piece = Image.fromarray(np.clip(s.data, 0, 255).astype(np.uint8), "RGBA")
            layer = Image.new("RGBA", image.size, (0, 0, 0, 0))
            layer.paste(piece, (x, y))
            image.alpha_composite(layer)
        done += 1
    return done
