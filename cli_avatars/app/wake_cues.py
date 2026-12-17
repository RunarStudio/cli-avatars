"""MVP.4 Wake cues, drawn in code like the others in ``cues``; they wait while a task is in focus (``chime_cues.cue``).

``wake``: a warm glass bell rising a fifth over a soft breath, when a click resumes a session.
``mitosis``: a deep wet swell that pinches into two bright bubbles popping apart left and right of a fifth, when a
new session starts with a handover. ``dispatch``: a dark low pull, a four-point crack and a violet shimmer falling
away, when Grok dispatches.
"""

from __future__ import annotations

import numpy as np

RATE = 22050
NAMES = ("wake", "mitosis", "dispatch")


def cue(app, name: str) -> None:
    from cli_avatars.app.chime_cues import cue as held_cue

    held_cue(app, name)


def sound(name: str) -> np.ndarray:
    return {"wake": _wake, "mitosis": _mitosis, "dispatch": _dispatch}[name]()


def _t(seconds: float) -> np.ndarray:
    return np.arange(int(RATE * seconds)) / RATE


def _env(t: np.ndarray, attack: float, decay: float) -> np.ndarray:
    return np.minimum(1.0, t / attack) * np.exp(-t * decay)


def _add(out: np.ndarray, at: float, part: np.ndarray) -> None:
    start = int(RATE * at)
    end = min(len(out), start + len(part))
    out[start:end] += part[: end - start].astype(np.float32)


def _bell(pitch: float, seconds: float, decay: float) -> np.ndarray:
    t = _t(seconds)
    tone = np.sin(2 * np.pi * pitch * t) + 0.35 * np.sin(2 * np.pi * pitch * 2.76 * t) * np.exp(-t * 9)
    return tone * _env(t, 0.004, decay)


def _air(seconds: float, smooth: int, seed: int) -> np.ndarray:
    raw = np.random.default_rng(seed).standard_normal(int(RATE * seconds))
    return np.convolve(raw, np.ones(smooth) / smooth, "same")


def _wake() -> np.ndarray:
    out = np.zeros(int(RATE * 1.0), np.float32)
    t = _t(0.35)
    _add(out, 0.0, _air(0.35, 40, 3) * np.sin(np.pi * t / 0.35) * 0.18)
    _add(out, 0.05, _bell(523.25, 0.9, 5.0) * 0.32)
    _add(out, 0.17, _bell(783.99, 0.8, 5.5) * 0.28)
    return out


def _bubble(f0: float, f1: float, seconds: float, pan_gain: float) -> np.ndarray:
    """A bubble pop: a sine gliding up fast with a quick decay."""
    t = _t(seconds)
    f = f0 + (f1 - f0) * (1 - np.exp(-t * 30))
    phase = 2 * np.pi * np.cumsum(f) / RATE
    return np.sin(phase) * _env(t, 0.002, 22) * pan_gain


def _mitosis() -> np.ndarray:
    out = np.zeros(int(RATE * 1.4), np.float32)
    t = _t(0.55)
    swell_f = 70 + 90 * t / 0.55
    swell = np.sin(2 * np.pi * np.cumsum(swell_f) / RATE) * np.sin(np.pi * t / 0.55) ** 2
    wobble = 1 + 0.35 * np.sin(2 * np.pi * 9 * t)
    _add(out, 0.0, swell * wobble * 0.55)
    _add(out, 0.0, _air(0.55, 90, 5) * np.sin(np.pi * t / 0.55) * 0.12)
    _add(out, 0.52, _bubble(380, 880, 0.18, 0.55))
    _add(out, 0.60, _bubble(420, 1318.5, 0.18, 0.5))
    _add(out, 0.70, _bell(1046.5, 0.6, 6.0) * 0.18)
    _add(out, 0.76, _bell(1568.0, 0.55, 6.5) * 0.15)
    return out


def _dispatch() -> np.ndarray:
    out = np.zeros(int(RATE * 1.3), np.float32)
    t = _t(0.4)
    pull = np.sin(2 * np.pi * np.cumsum(55 + 40 * (t / 0.4) ** 2) / RATE) * (t / 0.4) ** 1.5
    _add(out, 0.0, pull * 0.5)
    crack = _air(0.06, 2, 9) * _env(_t(0.06), 0.0005, 60)
    _add(out, 0.4, crack * 0.6)
    for k, pitch in enumerate((1396.9, 1864.7, 2489.0, 1661.2)):
        _add(out, 0.42 + 0.05 * k, _bell(pitch, 0.7, 7.0 + k) * 0.12)
    return out
