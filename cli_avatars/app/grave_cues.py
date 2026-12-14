"""DUNGEON-MAP.7 cementerio cues drawn in code like those in ``cues``, both soft: grave-wind (a low night wind
that swells and dies, a thin whistle in it) and grave-owl (an owl far off, two hoots)."""

from __future__ import annotations

import numpy as np

RATE = 22050


def sound(name: str) -> np.ndarray:
    return {"grave-wind": _wind, "grave-owl": _owl}[name]()


def _wind() -> np.ndarray:
    """Air over the stones: slow filtered noise under one long swell, a faint whistle that bends."""
    n = int(RATE * 3.0)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(211)
    low = np.convolve(rng.standard_normal(n), np.ones(220) / 220, "same") * 7.0
    mid = np.convolve(rng.standard_normal(n), np.ones(40) / 40, "same") * 1.2
    swell = np.sin(np.pi * t / t[-1]) ** 2 * (0.75 + 0.25 * np.sin(2 * np.pi * 0.7 * t + 1.0))
    whistle = np.sin(2 * np.pi * (520.0 * t + 28.0 * np.sin(2 * np.pi * 0.45 * t))) * 0.035 * swell ** 3
    return (((low + mid) * swell + whistle) * 0.3).astype(np.float32)


def _owl() -> np.ndarray:
    """Two round hoots, the second longer, each sliding down a little."""
    n = int(RATE * 1.5)
    out = np.zeros(n, np.float32)
    for start, long in ((0.05, 0.32), (0.55, 0.7)):
        t = np.arange(int(RATE * long)) / RATE
        tone = np.sin(2 * np.pi * (372.0 * t - 34.0 * t * t)) + 0.22 * np.sin(2 * np.pi * (744.0 * t - 68.0 * t * t))
        shape = np.minimum(1.0, t / 0.06) * np.minimum(1.0, (long - t) / 0.14)
        at = int(RATE * start)
        out[at:at + t.size] += (tone * shape).astype(np.float32)
    return (out * 0.16).astype(np.float32)
