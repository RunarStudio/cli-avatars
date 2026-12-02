"""Beat grid from tracked beat and downbeat times, extended to cover every hit."""
from __future__ import annotations

from bisect import bisect_right
from collections import Counter
from dataclasses import dataclass

MIN_SNARES = 8  # fewer snares than this keep the tracked tempo
MARGIN = 0.2  # share of snares on 2 and 4 another octave must gain over the tracked one
MIN_PERIOD = 0.3  # s: beats tracked closer than this (over 200 BPM) are subdivisions when the song has slower beats
METER_SHARE = 0.5  # share of bars the usual downbeat spacing must hold for the downbeats to set the bars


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
    ts = _fill_skipped(_thin_fast(ts))
    starts = sorted({min(range(len(ts)), key=lambda i: abs(ts[i] - d)) for d in downbeats})
    starts = _split_long_bars(_trusted_starts(starts, len(ts), meter))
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


def _thin_fast(ts: list[float]) -> list[float]:
    """Drops beats tracked on subdivisions: of a run under MIN_PERIOD apart, keeps the beats nearest one song beat
    (median of the slower intervals) after the last kept one."""
    gaps = [b - a for a, b in zip(ts, ts[1:])]
    slow = sorted(g for g in gaps if g >= MIN_PERIOD)
    if not slow or len(slow) == len(gaps):
        return ts
    period = slow[len(slow) // 2]
    out = [ts[0]]
    for i in range(1, len(ts)):
        t = ts[i]
        if (t - ts[i - 1] >= MIN_PERIOD or i + 1 == len(ts)
                or abs(t - out[-1] - period) < abs(ts[i + 1] - out[-1] - period)):
            out.append(t)
    return out


def _trusted_starts(starts: list[int], n: int, meter: int) -> list[int]:
    """Downbeat beat indices with each 1-beat bar merged into the next; bars of `meter` beats from the first
    downbeat when no bar length of 2+ beats holds METER_SHARE of the bars (downbeats missing or on most beats)."""
    sizes = [b - a for a, b in zip(starts, starts[1:])]
    usual, count = Counter(sizes).most_common(1)[0] if sizes else (0, 0)
    if not sizes or usual < 2 or count < METER_SHARE * len(sizes):
        return list(range(starts[0] if starts else 0, n, meter))
    out = starts[:1]
    for s in starts[1:]:
        if s - out[-1] > 1:
            out.append(s)
    return out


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


def halve(grid: BeatGrid, phase: int = 0) -> BeatGrid:
    """Every other beat of each bar; bar pairs from bar `phase` make one bar (bar 0 alone when phase is 1)."""
    keep, starts, bars = [], [], grid.bars()
    for n, (s, c) in enumerate(bars):
        if n == 0 or (n - phase) % 2 == 0:
            starts.append(len(keep))
        keep += range(s, s + c, 2)
    ts = [grid.times[i] for i in keep] + [grid.times[-1]]
    size = Counter(c for _, c in bars).most_common(1)[0][0]
    while len(ts) - 1 - starts[-1] < size:
        ts.append(2 * ts[-1] - ts[-2])
    return BeatGrid(ts, starts)


def double(grid: BeatGrid) -> BeatGrid:
    """A beat between every two; each bar splits into bars of 4 beats."""
    ts = grid.times
    times = [x for a, b in zip(ts, ts[1:]) for x in (a, (a + b) / 2)] + [ts[-1]]
    return BeatGrid(times, [k for s, c in grid.bars() for k in range(2 * s, 2 * (s + c), 4)])


def _near(grid: BeatGrid, times: list[float], tol: float, on) -> int:
    """How many times fall within `tol` beats of a beat whose index in its bar passes `on(index)`."""
    pos = [0] * (len(grid.times) - 1)
    for s, c in grid.bars():
        pos[s:s + c] = range(c)
    n = 0
    for t in times:
        p = grid.position(t)
        k = round(p)
        n += 0 <= k < len(pos) and abs(p - k) < tol and on(pos[k])
    return n


def fit_octave(grid: BeatGrid, snares: list[float], downs: list[float]) -> tuple[BeatGrid, float]:
    """The grid at the tempo octave that puts most snares on beats 2 and 4, with its beat length in tracked
    beats; a halved grid starts its bars where the kick and crash (`downs`) land on 1."""
    if len(snares) < MIN_SNARES:
        return grid, 1
    halves = [halve(grid, 0), halve(grid, 1)]
    best = max(halves, key=lambda g: _near(g, downs, 1 / 16, lambda i: i == 0))
    tried = [(grid, 1.0), (best, 2.0), (double(grid), 0.5)]
    share = [_near(g, snares, 1 / (8 * span), lambda i: i % 2 == 1) / len(snares) for g, span in tried]
    k = max((1, 2), key=lambda k: share[k])
    return tried[k] if share[k] > share[0] + MARGIN else tried[0]
