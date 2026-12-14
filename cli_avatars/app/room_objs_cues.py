"""YOU-ON-MAP.4 cues drawn in code like those in ``cues``, all short and soft: obj-sit (a chair's creak and a
cushion's thump), obj-chest (a latch, a hinge's creak, a bright glint), obj-book (a book slid off the shelf and
pages fluttering), obj-frame (a frame scraped true on its nail, one small chime)."""

from __future__ import annotations

import numpy as np

RATE = 22050


def sound(name: str) -> np.ndarray:
    return {"obj-sit": _sit, "obj-chest": _chest, "obj-book": _book, "obj-frame": _frame}[name]()


def _put(out: np.ndarray, at: float, clip: np.ndarray) -> None:
    start = int(RATE * at)
    clip = clip[:max(0, out.size - start)]
    out[start:start + clip.size] += clip.astype(np.float32)


def _creak(seconds: float, low: float, high: float, seed: int) -> np.ndarray:
    """Dry wood under load: a pitch that climbs in small stick-slip jumps."""
    n = int(RATE * seconds)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(seed)
    hz = low + (high - low) * (t / seconds) + 14.0 * np.sin(2 * np.pi * 9.0 * t)
    saw = 2.0 * ((np.cumsum(hz) / RATE) % 1.0) - 1.0
    grit = 0.55 + 0.45 * (np.convolve(rng.standard_normal(n), np.ones(60) / 60, "same") * 8.0 > 0)
    return saw * grit * np.sin(np.pi * t / seconds) ** 1.5 * 0.16


def _thump(hz: float, seconds: float, seed: int) -> np.ndarray:
    n = int(RATE * seconds)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(seed)
    body = np.sin(2 * np.pi * (hz * t - 0.5 * hz * 0.9 * t * t / seconds)) * np.exp(-t * 26)
    return body * 0.6 + np.convolve(rng.standard_normal(n), np.ones(30) / 30, "same") * np.exp(-t * 50) * 0.5


def _ping(hz: float, seconds: float, gain: float = 0.3) -> np.ndarray:
    t = np.arange(int(RATE * seconds)) / RATE
    tone = sum(g * np.sin(2 * np.pi * hz * k * t) for k, g in ((1.0, 1.0), (2.01, 0.4), (3.02, 0.2)))
    return tone * np.exp(-t * 9.0) * np.minimum(1.0, t / 0.002) * gain


def _sit() -> np.ndarray:
    out = np.zeros(int(RATE * 0.7), np.float32)
    _put(out, 0.0, _thump(88.0, 0.22, 301))
    _put(out, 0.08, _creak(0.34, 210.0, 320.0, 302))
    _put(out, 0.42, _creak(0.16, 300.0, 250.0, 303) * 0.6)
    return out * 0.8


def _chest() -> np.ndarray:
    out = np.zeros(int(RATE * 1.5), np.float32)
    t = np.arange(int(RATE * 0.05)) / RATE
    latch = np.sin(2 * np.pi * 1900.0 * t) * np.exp(-t * 120) * 0.4
    _put(out, 0.0, latch)
    _put(out, 0.07, latch * 0.7)
    _put(out, 0.12, _creak(0.48, 150.0, 260.0, 311))
    _put(out, 0.58, _thump(120.0, 0.12, 312) * 0.5)
    for at, hz in ((0.62, 1568.0), (0.74, 2093.0), (0.88, 2637.0), (1.04, 3136.0)):
        _put(out, at, _ping(hz, 0.42, 0.14))
    return out * 0.85


def _book() -> np.ndarray:
    out = np.zeros(int(RATE * 1.5), np.float32)
    n = int(RATE * 0.22)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(321)
    slide = np.convolve(rng.standard_normal(n), np.ones(14) / 14, "same") * np.sin(np.pi * t / t[-1]) * 0.9
    _put(out, 0.0, slide)
    _put(out, 0.24, _thump(160.0, 0.1, 322) * 0.45)
    for i in range(7):
        m = int(RATE * 0.07)
        k = np.arange(m) / RATE
        page = np.diff(rng.standard_normal(m + 1)) * np.exp(-k * 60) * (0.28 + 0.05 * (i % 3))
        _put(out, 0.42 + i * 0.13 + 0.02 * (i % 2), page)
    return out * 0.8


def _frame() -> np.ndarray:
    out = np.zeros(int(RATE * 0.9), np.float32)
    n = int(RATE * 0.2)
    t = np.arange(n) / RATE
    rng = np.random.default_rng(331)
    scrape = np.convolve(rng.standard_normal(n), np.ones(6) / 6, "same") * np.sin(np.pi * t / t[-1]) * 0.5 \
        * (0.6 + 0.4 * np.sin(2 * np.pi * 38.0 * t))
    _put(out, 0.0, scrape)
    _put(out, 0.22, _thump(240.0, 0.07, 332) * 0.5)
    _put(out, 0.3, _thump(300.0, 0.06, 333) * 0.35)
    _put(out, 0.42, _ping(1760.0, 0.45, 0.2))
    return out * 0.85
