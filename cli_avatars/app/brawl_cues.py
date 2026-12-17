"""MVP.6 brawl cues drawn in code like those in ``cues``, all soft: brawl-clash (two blades ringing off each other),
brawl-fall (a body hitting the flagstones under a short falling groan) and brawl-rise (earth cracking open under a
rising ghostly chime, when a fallen bot rises in the cemetery)."""

from __future__ import annotations

import numpy as np

RATE = 22050


def sound(name: str) -> np.ndarray:
    return {"brawl-clash": _clash, "brawl-fall": _fall, "brawl-rise": _rise}[name]()


def _ring(t: np.ndarray, freqs, decay: float) -> np.ndarray:
    return sum(np.sin(2 * np.pi * f * t) * a for f, a in freqs) * np.exp(-t / decay)


def _clash() -> np.ndarray:
    """A bright noise tick, then inharmonic steel partials ringing out."""
    n = int(RATE * 0.55)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(61)
    tick = rng.standard_normal(n) * np.exp(-t / 0.006) * 0.6
    steel = _ring(t, ((1870.0, 0.5), (2630.0, 0.35), (3910.0, 0.22), (5240.0, 0.12)), 0.11)
    return ((tick + steel) * 0.22).astype(np.float32)


def _fall() -> np.ndarray:
    """A low thud of filtered noise and a groan sliding down."""
    n = int(RATE * 0.9)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(67)
    thud = np.convolve(rng.standard_normal(n), np.ones(60) / 60, "same") * 9.0 * np.exp(-(t - 0.32).clip(0) / 0.07)
    thud[: int(RATE * 0.3)] = 0.0
    groan = np.sin(2 * np.pi * (210.0 * t - 70.0 * t * t)) * np.minimum(1.0, t / 0.04) * np.exp(-t / 0.22) * 0.5
    return ((thud + groan) * 0.25).astype(np.float32)


def _rise() -> np.ndarray:
    """Earth cracking (crackle in a swell), then two chimes rising a fifth with a shimmer."""
    n = int(RATE * 1.4)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(71)
    crack = rng.standard_normal(n) * (rng.random(n) < 0.05) * np.exp(-t / 0.35) * 0.9
    rumble = np.convolve(rng.standard_normal(n), np.ones(180) / 180, "same") * 6.0 * np.exp(-t / 0.4)
    out = crack + rumble
    for start, f in ((0.35, 440.0), (0.62, 660.0)):
        tt = (t - start).clip(0)
        out += np.where(t >= start, _ring(tt, ((f, 0.5), (f * 2.01, 0.18)), 0.45), 0.0)
    return (out * 0.2).astype(np.float32)
