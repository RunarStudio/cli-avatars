"""Beat grid from tracked beat and downbeat times, extended to cover every hit."""
from __future__ import annotations

from bisect import bisect_right
from dataclasses import dataclass


@dataclass
class BeatGrid:
    """Beat times (the last one closes the final beat) and the beat indices that start a bar."""
    times: list[float]
    bar_starts: list[int]

    def position(self, t: float) -> float:
        """Fractional beat index of an audio time, linear inside each beat and beyond the ends."""
        ts = self.times
        k = min(max(bisect_right(ts, t) - 1, 0), len(ts) - 2)
        return k + (t - ts[k]) / (ts[k + 1] - ts[k])

    def bars(self) -> list[tuple[int, int]]:
        """(first beat, beat count) of every bar."""
        ends = self.bar_starts[1:] + [len(self.times) - 1]
        return [(s, e - s) for s, e in zip(self.bar_starts, ends)]


def build_grid(beats: list[float], downbeats: list[float], first: float, last: float,
               meter: int = 4) -> BeatGrid:
    """Builds the grid: downbeats snap to the nearest beat, beats extend at the period of
    the nearest interval until hits in [first, last] fall inside, the last bar is completed."""
    ts = sorted(beats)
    if len(ts) < 2:
        raise ValueError("need at least two beats")
    starts = sorted({min(range(len(ts)), key=lambda i: abs(ts[i] - d)) for d in downbeats}) or [0]
    tail = starts[-1] - starts[-2] if len(starts) > 1 else meter
    # a hit more than half a 16th before the first beat needs an earlier beat
    while first < ts[0] - (ts[1] - ts[0]) / 8:
        ts.insert(0, 2 * ts[0] - ts[1])
        starts = [s + 1 for s in starts]
    while starts[0] >= meter:
        starts.insert(0, starts[0] - meter)
    if starts[0] > 0:
        starts.insert(0, 0)
    while ts[-1] <= last + (ts[-1] - ts[-2]) / 8 or (len(ts) - 1 - starts[-1]) % tail:
        ts.append(2 * ts[-1] - ts[-2])
        if len(ts) - 1 - starts[-1] > tail:
            starts.append(starts[-1] + tail)
    if starts[-1] == len(ts) - 1:
        starts.pop()
    return BeatGrid(ts, starts)
