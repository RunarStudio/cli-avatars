"""MVP.4: the Wake animations at 1x, two cells wide. No Tk.

Claude and Cursor (a new session): the button's handover sequence plays in one cell, then the cell divides: it
stretches from its middle, its waist pinches in under a rim of the button's light, and it parts into two cells.
Grok (Dispatch): its dispatch sequence plays in the middle, no split.
"""

from __future__ import annotations

import numpy as np
from PIL import Image

from cli_avatars.app import wake_art, wake_cursor, wake_grok

GAP = 6
WIDTH = 2 * wake_art.W + GAP
SPLIT = 9
LIGHT = {wake_art.__name__: wake_art.GOLD[3], wake_cursor.__name__: wake_cursor.CYAN[3],
         wake_grok.__name__: wake_grok.LILAC[3]}
DEEP = {wake_art.__name__: wake_art.GOLD[1], wake_cursor.__name__: wake_cursor.CYAN[1],
        wake_grok.__name__: wake_grok.LILAC[1]}


def frames(mod) -> list[Image.Image]:
    """The whole animation for button module ``mod``."""
    seq = "dispatch" if mod is wake_grok else "handover"
    mid = (WIDTH - wake_art.W) // 2
    out = [_canvas([(f, mid)]) for f in mod.frames(seq)]
    if mod is wake_grok:
        return out
    cell = np.asarray(mod.frames(seq)[-1]).copy()
    light, deep = LIGHT[mod.__name__], DEEP[mod.__name__]
    for i in range(1, SPLIT + 1):
        t = i / SPLIT
        width = wake_art.W + round((WIDTH - wake_art.W) * min(1.0, 1.6 * t))
        pinch = max(0.0, (t - 0.35) / 0.65)
        out.append(Image.fromarray(_divide(cell, width, pinch, light, deep)))
    out.append(_canvas([(mod.frames(seq)[-1], 0), (mod.frames(seq)[-1], WIDTH - wake_art.W)]))
    return out


def _canvas(cells) -> Image.Image:
    img = Image.new("RGBA", (WIDTH, wake_art.H), (0, 0, 0, 0))
    for cell, x in cells:
        img.alpha_composite(cell, (x, 0))
    return img


def _divide(cell: np.ndarray, width: int, pinch: float, light, deep) -> np.ndarray:
    """The cell stretched to ``width`` from its middle column, its waist pinched by ``pinch`` (0–1)."""
    h, w = wake_art.CELL, wake_art.W
    half = w // 2
    body = np.concatenate([cell[:h, :half], np.repeat(cell[:h, half:half + 1], width - w, 1), cell[:h, half:]], 1)
    out = np.zeros((wake_art.H, WIDTH, 4), np.uint8)
    x0 = (WIDTH - width) // 2
    out[:h, x0:x0 + width] = body
    if pinch <= 0:
        return out
    centre, reach = WIDTH / 2, max(4.0, (width - w) / 2 + 10)
    for x in range(x0, x0 + width):
        u = abs(x + 0.5 - centre) / reach
        if u >= 1:
            continue
        depth = pinch * (h / 2 + 1) * (1 - u * u) ** 2
        top, bottom = int(depth), h - int(depth)
        out[:top, x] = 0
        out[bottom:h, x] = 0
        if top < bottom:
            for y in (top, bottom - 1):
                out[y, x] = (*deep, 255)
            for y in (top + 1, bottom - 2):
                if top + 1 < bottom - 2:
                    out[y, x] = (*light, 255)
    return out
