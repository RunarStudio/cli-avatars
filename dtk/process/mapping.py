"""ADTOF output (GM label -> onset times) to dtk.core hits."""
from __future__ import annotations

# ADTOF Frame_RNN classes in model output order: bass drum, snare, toms, hi-hat, cymbals
ADTOF_LABELS = (35, 38, 47, 42, 49)
ADTOF_PIECES = {35: "kick", 38: "snare", 47: "tom_mid", 42: "hihat_closed", 49: "crash"}


def peaks_to_hits(peaks: dict, activations=None, fps: int = 100, labels=ADTOF_LABELS) -> list[dict]:
    """`{label: [seconds]}` -> sorted `[{"time", "piece", "velocity"}]`; velocity from the peak activation."""
    hits = []
    for label, times in peaks.items():
        col = labels.index(int(label))
        for t in times:
            v = 100
            if activations is not None and len(activations):
                frame = min(len(activations) - 1, max(0, round(t * fps)))
                v = max(1, min(127, round(float(activations[frame][col]) * 127)))
            hits.append({"time": round(float(t), 4), "piece": ADTOF_PIECES[int(label)], "velocity": v})
    return sorted(hits, key=lambda h: (h["time"], h["piece"]))
