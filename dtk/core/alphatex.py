"""alphaTex writer: one percussion track with named articulations, as alphaTab 1.9 reads it."""
from __future__ import annotations

from .model import PIECES, Beat, Score
from .tempo import bar_tempos

DURATION = {4: "4", 2: "8", 1: "16"}  # length in 16ths -> alphaTex duration


def _notes(slot: dict[str, int]) -> str:
    names = [PIECES[p][0] for p in PIECES if p in slot]
    if not names:
        return "r"
    return names[0] if len(names) == 1 else f"({' '.join(names)})"


def _beat(beat: Beat) -> list[str]:
    """Tokens of one beat; a run from an onset to the next splits into a note and rests."""
    onsets = [i for i, s in enumerate(beat.slots) if s]
    if beat.division == 3:
        if onsets in ([], [0]):
            return [f"{_notes(beat.slots[0])}.4"]
        return [f"{_notes(s)}.8 {{tu 3}}" for s in beat.slots]
    marks = ([0] if onsets[:1] != [0] else []) + onsets + [4]
    out = []
    for a, b in zip(marks, marks[1:]):
        text, size = _notes(beat.slots[a]), b - a
        for part in (4, 2, 1):
            while size >= part:
                out.append(f"{text}.{DURATION[part]}")
                text, size = "r", size - part
    return out


def to_alphatex(score: Score, title: str = "Drums") -> str:
    """Score -> alphaTex; bar tempo and time signature are written when they change."""
    arts = " ".join(f"\\articulation {name} {note}" for name, note in PIECES.values())
    tempos = bar_tempos(score)
    head = f'\\title "{title}"\n\\tempo {tempos[0]}\n.\n' \
           f'\\track "Drums" \\instrument percussion \\clef neutral {arts}\n'
    bars, ts, tempo = [], None, tempos[0]
    for bar, bpm in zip(score.bars, tempos):
        meta = []
        if len(bar.beats) != ts:
            ts = len(bar.beats)
            meta.append(f"\\ts {ts} 4")
        if bpm != tempo:
            tempo = bpm
            meta.append(f"\\tempo {tempo}")
        bars.append(" ".join(meta + [t for b in bar.beats for t in _beat(b)]))
    return head + " |\n".join(bars) + "\n"
