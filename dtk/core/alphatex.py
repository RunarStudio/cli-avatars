"""alphaTex writer: one percussion track with named articulations, as alphaTab 1.9 reads it."""
from __future__ import annotations

from .model import PIECES, Beat, Score
from .tempo import bar_tempos



def _notes(slot: dict[str, int]) -> str:
    names = [PIECES[p][0] for p in PIECES if p in slot]
    if not names:
        return "r"
    return names[0] if len(names) == 1 else f"({' '.join(names)})"


def _beat(beat: Beat) -> list[str]:
    """Tokens of one beat; a run from an onset to the next splits into a note and rests (16ths or 32nds), a
    triplet beat (8ths or 16ths) writes every slot."""
    onsets = [i for i, s in enumerate(beat.slots) if s]
    d = beat.division
    if d % 3 == 0:
        if onsets in ([], [0]):
            return [f"{_notes(beat.slots[0])}.4"]
        return [f"{_notes(s)}.{8 * d // 3} {{tu 3}}" for s in beat.slots]
    marks = ([0] if onsets[:1] != [0] else []) + onsets + [d]
    out = []
    for a, b in zip(marks, marks[1:]):
        text, size, part = _notes(beat.slots[a]), b - a, d
        while size:
            while part > size:
                part //= 2
            out.append(f"{text}.{4 * d // part}")
            text, size = "r", size - part
    return out


def to_alphatex(score: Score, title: str = "Drums") -> str:
    """Score -> alphaTex; bar tempo and time signature are written when they change; the empty bars before
    the first hit are one multi-bar rest marked "Intro"."""
    arts = " ".join(f"\\articulation {name} {note}" for name, note in PIECES.values())
    tempos = bar_tempos(score)
    intro = next((n for n, bar in enumerate(score.bars) if any(s for b in bar.beats for s in b.slots)), 0)
    rests = " { multiBarRest }" if intro else ""
    head = f'\\title "{title}"\n\\tempo {tempos[0]}\n.\n' \
           f'\\track "Drums"{rests} \\instrument percussion \\clef neutral {arts}\n'
    bars, ts, tempo = [], None, tempos[0]
    for bar, bpm in zip(score.bars, tempos):
        meta = []
        if len(bar.beats) != ts:
            ts = len(bar.beats)
            meta.append(f"\\ts {ts} 4")
        if bpm != tempo:
            tempo = bpm
            meta.append(f"\\tempo {tempo}")
        tokens = [t for b in bar.beats for t in _beat(b)]
        if intro and not bars:
            tokens[0] += f' {{txt "Intro · {intro} {"compás" if intro == 1 else "compases"}"}}'
        bars.append(" ".join(meta + tokens))
    return head + " |\n".join(bars) + "\n"
