"""FORJA cues drawn in code like those in ``cues``: hammer and hammer-b (a smith's hammer on the anvil, two
pitches), bellows (a breath of air and the fire's roar), lava (a bubble bursting and its sizzle), alarm (the brass
bell rung hard, three times), crackle (a fire eating wood), hiss (steam off cooling rock)."""

from __future__ import annotations

import numpy as np

RATE = 22050


def sound(name: str) -> np.ndarray:
    return {"hammer": lambda: _hammer(1.0), "hammer-b": lambda: _hammer(0.84), "bellows": _bellows,
            "lava": _lava, "alarm": _alarm, "crackle": _crackle, "hiss": _hiss}[name]()


def _hammer(pitch: float) -> np.ndarray:
    """Steel on steel: a hard click, a short ring of three bright partials and the anvil's low knock."""
    n = int(RATE * 0.42)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(101)
    ring = sum(gain * np.sin(2 * np.pi * hz * pitch * t) * np.exp(-t * fade)
               for hz, gain, fade in ((2140.0, 0.5, 16.0), (3390.0, 0.3, 24.0), (5210.0, 0.18, 34.0)))
    click = np.diff(rng.standard_normal(n + 1)) * np.exp(-t * 320) * 0.5
    knock = np.sin(2 * np.pi * 170.0 * pitch * t) * np.exp(-t * 38) * 0.55
    return ((ring + click + knock) * np.minimum(1.0, t / 0.001) * 0.8).astype(np.float32)


def _bellows() -> np.ndarray:
    """Air pushed through leather: a breath that swells and falls, the fire roaring up under it."""
    n = int(RATE * 0.7)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(103)
    swell = np.sin(np.pi * t / t[-1]) ** 1.6
    air = np.convolve(rng.standard_normal(n), np.ones(9) / 9, "same") * swell * 1.1
    roar = np.convolve(rng.standard_normal(n), np.ones(140) / 140, "same") * np.minimum(1.0, t / 0.25) \
        * np.minimum(1.0, (t[-1] - t) / 0.3) * 5.0
    return ((air + roar) * 0.7).astype(np.float32)


def _lava() -> np.ndarray:
    """A thick bubble: a low note sliding up, a soft burst, then a short sizzle."""
    n = int(RATE * 0.5)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(107)
    bloop = np.sin(2 * np.pi * (110.0 * t + 420.0 * t * t)) * np.exp(-t * 16) * 0.9
    sizzle = np.diff(rng.standard_normal(n + 1)) * np.exp(-np.maximum(0.0, t - 0.1) * 14) * (t > 0.1) * 0.16
    return ((bloop + sizzle) * np.minimum(1.0, t / 0.004)).astype(np.float32)


def _alarm() -> np.ndarray:
    """A brass bell struck three times in a hurry: a clank, then partials that beat against each other."""
    n = int(RATE * 1.05)
    out = np.zeros(n, np.float32)
    rng = np.random.default_rng(109)
    for k, start in enumerate((0.0, 0.3, 0.6)):
        t = np.arange(n - int(RATE * start)) / RATE
        ring = sum(gain * np.sin(2 * np.pi * hz * t) * np.exp(-t * fade)
                   for hz, gain, fade in ((784.0, 0.5, 5.0), (1181.0, 0.34, 7.0), (1973.0, 0.22, 10.0),
                                          (2630.0, 0.12, 14.0), (791.0, 0.3, 5.0)))
        clank = np.diff(rng.standard_normal(t.size + 1)) * np.exp(-t * 240) * 0.45
        out[int(RATE * start):] += ((ring + clank) * np.minimum(1.0, t / 0.002) * (0.8 + 0.1 * k)).astype(np.float32)
    return (out * np.minimum(1.0, (n - np.arange(n)) / (RATE * 0.15)) * 0.62).astype(np.float32)


def _crackle() -> np.ndarray:
    """Fire on wood: a low rush with sharp snaps scattered over it."""
    n = int(RATE * 0.95)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(127)
    rush = np.convolve(rng.standard_normal(n), np.ones(60) / 60, "same") * 2.6
    snaps = np.zeros(n, np.float32)
    for at in rng.integers(0, n - 400, 26):
        size = int(rng.integers(60, 320))
        snaps[at:at + size] += (np.diff(rng.standard_normal(size + 1)) * np.exp(-np.arange(size) / (size * 0.22))
                                * rng.uniform(0.25, 0.9)).astype(np.float32)
    fade = np.minimum(1.0, t / 0.06) * np.minimum(1.0, (t[-1] - t) / 0.2)
    return ((rush + snaps) * fade * 0.6).astype(np.float32)


def _hiss() -> np.ndarray:
    """Water on hot rock: a bright rush of steam that thins out."""
    n = int(RATE * 1.1)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(131)
    steam = np.diff(rng.standard_normal(n + 1)) * np.exp(-t * 3.2) * 0.3
    body = np.convolve(rng.standard_normal(n), np.ones(5) / 5, "same") * np.exp(-t * 5.0) * 0.3
    return ((steam + body) * np.minimum(1.0, t / 0.02)).astype(np.float32)
