"""Loading of hit events and beat times; flam and double-hit merging."""
from __future__ import annotations

import json

from .model import PIECES, Hit

ALIASES = {
    "bd": "kick", "kick_drum": "kick", "sd": "snare", "hh": "hihat_closed", "hihat": "hihat_closed",
    "hh_closed": "hihat_closed", "hh_open": "hihat_open", "cy": "crash", "cymbal": "crash",
    "rd": "ride", "tom": "tom_mid", "ht": "tom_high", "mt": "tom_mid", "lt": "tom_low", "ft": "tom_low",
}
GM_TO_PIECE = {
    35: "kick", 36: "kick", 37: "snare", 38: "snare", 40: "snare", 42: "hihat_closed",
    44: "hihat_closed", 46: "hihat_open", 49: "crash", 52: "crash", 55: "crash", 57: "crash",
    51: "ride", 53: "ride", 59: "ride", 48: "tom_high", 50: "tom_high", 45: "tom_mid",
    47: "tom_mid", 41: "tom_low", 43: "tom_low",
}


def piece_name(p) -> str:
    """Normalizes a piece name, alias or GM drum note to a key of PIECES."""
    if isinstance(p, int):
        name = GM_TO_PIECE.get(p)
    else:
        name = ALIASES.get(str(p).lower(), str(p).lower())
    if name not in PIECES:
        raise ValueError(f"unknown drum piece: {p!r}")
    return name


def load_hits(path) -> list[Hit]:
    """Reads `[{"time", "piece", "velocity"?}]` or `{"hits": [...]}`."""
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    rows = data["hits"] if isinstance(data, dict) else data
    return [Hit(float(r.get("time", r.get("time_s"))), piece_name(r["piece"]),
                max(1, min(127, int(r.get("velocity") or 100)))) for r in rows]


def load_beats(path) -> tuple[list[float], list[float]]:
    """Reads `{"beats": [...], "downbeats": [...]}` (seconds)."""
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    return [float(t) for t in data["beats"]], [float(t) for t in data.get("downbeats", [])]


def merge_close(hits: list[Hit], window: float = 0.03) -> list[Hit]:
    """Merges same-piece hits closer than `window` s (flams, double detections) into the loudest."""
    out: list[Hit] = []
    last: dict[str, int] = {}
    for h in sorted(hits, key=lambda h: h.time):
        i = last.get(h.piece)
        if i is not None and h.time - out[i].time < window:
            if h.velocity > out[i].velocity:
                out[i] = h
            continue
        last[h.piece] = len(out)
        out.append(h)
    return out
