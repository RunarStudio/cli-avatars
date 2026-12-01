"""Quantizer: snaps hits to a per-beat grid of 16ths or 8th triplets, whichever fits best."""
from __future__ import annotations

import math

from .events import merge_close
from .grid import BeatGrid, build_grid
from .model import Bar, Beat, Hit, Score

DIVISIONS = (4, 3)  # 16ths, 8th triplets; the first wins a tie


def quantize(hits: list[Hit], grid: BeatGrid, merge_window: float = 0.03) -> Score:
    """Builds the score: each beat takes the division with the least summed snap error."""
    n = len(grid.times) - 1
    per_beat: list[list[tuple[float, Hit]]] = [[] for _ in range(n)]
    for h in merge_close(hits, merge_window):
        p = grid.position(h.time)
        k = min(max(math.floor(p + 1 / 8), 0), n - 1)
        per_beat[k].append((p - k, h))

    beats = [Beat(grid.times[k], grid.times[k + 1] - grid.times[k],
                  min(DIVISIONS, key=lambda d: (sum(abs(f - round(f * d) / d) for f, _ in per_beat[k]),
                                                 DIVISIONS.index(d))))
             for k in range(n)]
    for k, beat in enumerate(beats):
        for f, h in per_beat[k]:
            i = round(f * beat.division)
            target, i = (beats[k + 1], 0) if i >= beat.division and k + 1 < n else (beat, min(max(i, 0), beat.division - 1))
            slot = target.slots[i]
            slot[h.piece] = max(slot.get(h.piece, 0), h.velocity)

    bars = [Bar(beats[s:s + c]) for s, c in grid.bars()]
    if len(bars) > 1 and len(bars[0].beats) < len(bars[1].beats):
        bars[0].pickup = True
        if not any(s for b in bars[0].beats for s in b.slots):
            bars.pop(0)
    return Score(bars)


def score_from(hits: list[Hit], beats: list[float], downbeats: list[float], meter: int = 4) -> Score:
    """Quantizes hits against tracked beats and downbeats."""
    if not hits:
        raise ValueError("no hits")
    times = [h.time for h in hits]
    return quantize(hits, build_grid(beats, downbeats, min(times), max(times), meter))


def grid_of(score: Score) -> BeatGrid:
    """The beat grid a score was quantized on."""
    beats = score.beats
    starts, k = [], 0
    for bar in score.bars:
        starts.append(k)
        k += len(bar.beats)
    return BeatGrid([b.time for b in beats] + [beats[-1].time + beats[-1].duration], starts)
