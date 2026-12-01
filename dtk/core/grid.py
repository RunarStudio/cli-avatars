"""Beat grid from tracked beat and downbeat times, extended to cover every hit."""
from __future__ import annotations

from bisect import bisect_right
from collections import Counter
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
    ts = _fill_skipped(ts)
    starts = sorted({min(range(len(ts)), key=lambda i: abs(ts[i] - d)) for d in downbeats}) or [0]
    starts = _split_long_bars(starts)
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


def _fill_skipped(ts: list[float]) -> list[float]:
    """Inserts the beats a tracker skipped: an interval near k times the median beat gets k - 1 beats."""
    gaps = sorted(b - a for a, b in zip(ts, ts[1:]))
    period = gaps[len(gaps) // 2]
    out = [ts[0]]
    for t in ts[1:]:
        a = out[-1]
        k = round((t - a) / period)
        if k >= 2 and abs((t - a) / period - k) < 0.25:
            out += [a + (t - a) * i / k for i in range(1, k)]
        out.append(t)
    return out


def _split_long_bars(starts: list[int]) -> list[int]:
    """A bar of k times the usual beat count (downbeats tracked at half tempo) becomes k bars."""
    sizes = [b - a for a, b in zip(starts, starts[1:])]
    if not sizes:
        return starts
    usual = Counter(sizes).most_common(1)[0][0]
    out = []
    for a, size in zip(starts, sizes + [usual]):
        out += range(a, a + size, usual) if size > usual and size % usual == 0 else [a]
    return out
