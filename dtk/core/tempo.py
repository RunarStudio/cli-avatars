"""Tempo map: audio time of every beat and bar, in the tick space of the score and the MIDI."""
from __future__ import annotations

from .midi import PPQ
from .model import Score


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
