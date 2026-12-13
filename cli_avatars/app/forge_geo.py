"""FORJA layer geometry: the layer's box around the room, tile points to layer pixels and back. No Tk."""

from __future__ import annotations

import zlib
from functools import lru_cache

import numpy as np

from cli_avatars.app import forge

W_T, H_T = forge.SIZE
X0, Y0 = -H_T * forge.HALF_W - 2, -50
SIZE = ((W_T + H_T) * forge.HALF_W + 4, (W_T + H_T) * forge.HALF_H - Y0 + 4)


def crc(*parts) -> int:
    return zlib.crc32(repr(parts).encode())


def loc(u: float, v: float, z: float = 0.0) -> tuple[float, float]:
    """Layer pixel of the room's tile point ``(u, v)``, ``z`` pixels up."""
    x, y = forge.px(u, v)
    return x - X0, y - z - Y0


def put(px, x: float, y: float, colour, alpha: int = 255) -> None:
    x, y = round(x), round(y)
    if 0 <= x < SIZE[0] and 0 <= y < SIZE[1]:
        px[x, y] = (*colour[:3], alpha)


@lru_cache(maxsize=1)
def tiles() -> tuple[np.ndarray, np.ndarray]:
    """``(u, v)`` of every layer pixel taken as a floor point."""
    ys, xs = np.mgrid[0:SIZE[1], 0:SIZE[0]].astype(np.float32)
    a, b = (xs + X0) / forge.HALF_W, (ys + Y0) / forge.HALF_H
    return (a + b) / 2.0, (b - a) / 2.0


@lru_cache(maxsize=1)
def floor() -> np.ndarray:
    u, v = tiles()
    return (u >= 0) & (u <= W_T) & (v >= 0) & (v <= H_T)
