"""Tempo map: audio time of every beat and bar, in the tick space of the score and the MIDI."""
from __future__ import annotations

from .model import Score

PPQ = 960  # alphaTab's own ticks per quarter
MIN_CHANGE = 2.0  # BPM off the section's mean tempo that starts a new tempo marking


def bar_tempos(score: Score) -> list[int]:
    """Printed tempo of each bar: steady sections share one value, so beat jitter writes no marking."""
    sections: list[list] = []  # [beats, seconds, bar indices]
    for n, bar in enumerate(score.bars):
        sec = sections[-1] if sections else None
        if sec is None or (not bar.pickup and sec[1] and abs(bar.bpm - 60 * sec[0] / sec[1]) >= MIN_CHANGE):
            sec = [0, 0.0, []]
            sections.append(sec)
        sec[2].append(n)
        if not bar.pickup:
            sec[0] += len(bar.beats)
            sec[1] += bar.end - bar.start
    out = [0] * len(score.bars)
    for beats, seconds, bars in sections:
        bpm = round(60 * beats / seconds if seconds else score.bars[bars[0]].bpm)
        for n in bars:
            out[n] = bpm
    return out


def tempo_map(score: Score) -> dict:
    """Beats and bars with audio seconds and ticks; the client interpolates between beats."""
    beats, bars, tick = [], [], 0
    for n, bar in enumerate(score.bars):
        bars.append({"bar": n, "start_s": round(bar.start, 6), "end_s": round(bar.end, 6), "tick": tick,
                     "beats": len(bar.beats), "bpm": round(bar.bpm, 3), "pickup": bar.pickup})
        for i, beat in enumerate(bar.beats):
            beats.append({"time_s": round(beat.time, 6), "bar": n, "beat": i, "tick": tick,
                          "division": beat.division})
            tick += PPQ
    return {"ppq": PPQ, "offset_s": round(score.bars[0].start, 6), "end_s": round(score.bars[-1].end, 6),
            "end_tick": tick, "bars": bars, "beats": beats}
