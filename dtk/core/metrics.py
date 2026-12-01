"""Onset F1 per drum piece, one-to-one matching within a tolerance."""
from __future__ import annotations

from .model import Hit


def f1(reference: list[float], estimate: list[float], tolerance: float = 0.05) -> tuple[float, float, float]:
    """(precision, recall, f1) of onset times; greedy matching in time order is optimal in 1-D."""
    ref, est = sorted(reference), sorted(estimate)
    i = j = hits = 0
    while i < len(ref) and j < len(est):
        if abs(ref[i] - est[j]) <= tolerance:
            hits, i, j = hits + 1, i + 1, j + 1
        elif est[j] < ref[i]:
            j += 1
        else:
            i += 1
    p = hits / len(est) if est else float(not ref)
    r = hits / len(ref) if ref else float(not est)
    return p, r, (2 * p * r / (p + r) if p + r else 0.0)


def f1_per_piece(reference: list[Hit], estimate: list[Hit], tolerance: float = 0.05) -> dict[str, tuple[float, float, float]]:
    """F1 for every piece present in either list."""
    pieces = sorted({h.piece for h in reference} | {h.piece for h in estimate})
    return {p: f1([h.time for h in reference if h.piece == p], [h.time for h in estimate if h.piece == p], tolerance)
            for p in pieces}
