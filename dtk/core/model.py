"""Data model of a quantized drum score."""
from __future__ import annotations

from dataclasses import dataclass, field

# piece: (alphaTex articulation name, GM drum note); order is the chord order in the score
PIECES = {
    "crash": ("C", 49),
    "ride": ("R", 51),
    "hihat_open": ("O", 46),
    "hihat_closed": ("H", 42),
    "tom_high": ("T1", 48),
    "tom_mid": ("T2", 47),
    "snare": ("S", 38),
    "tom_low": ("T3", 43),
    "kick": ("K", 36),
}


@dataclass(frozen=True)
class Hit:
    """One drum onset in audio time."""
    time: float
    piece: str
    velocity: int = 100


@dataclass
class Beat:
    """One beat of the grid: its audio span and the hits per grid slot (piece -> velocity)."""
    time: float
    duration: float
    division: int = 4
    slots: list[dict[str, int]] = field(default_factory=list)

    def __post_init__(self):
        if not self.slots:
            self.slots = [{} for _ in range(self.division)]

    def slot_time(self, i: int) -> float:
        return self.time + self.duration * i / self.division


@dataclass
class Bar:
    """A bar of beats; a pickup bar holds fewer beats than the next bar."""
    beats: list[Beat]
    pickup: bool = False

    @property
    def start(self) -> float:
        return self.beats[0].time

    @property
    def end(self) -> float:
        return self.beats[-1].time + self.beats[-1].duration

    @property
    def bpm(self) -> float:
        return 60.0 * len(self.beats) / (self.end - self.start)


@dataclass
class Score:
    """Quantized drum part: bars of beats, in audio time."""
    bars: list[Bar]

    @property
    def beats(self) -> list[Beat]:
        return [b for bar in self.bars for b in bar.beats]

    def hits(self) -> list[Hit]:
        """Renders the score back to hits at the exact grid times."""
        return [Hit(beat.slot_time(i), piece, vel)
                for beat in self.beats for i, slot in enumerate(beat.slots)
                for piece, vel in sorted(slot.items())]

    def grid_text(self) -> str:
        """One line per bar and piece: `<bar> <piece> <slots per beat>`, x = hit."""
        lines = []
        for n, bar in enumerate(self.bars):
            for piece in PIECES:
                cells = [''.join('x' if piece in s else '.' for s in b.slots) for b in bar.beats]
                if any('x' in c for c in cells):
                    lines.append(f"{n} {piece:<12} {' '.join(cells)}")
        return '\n'.join(lines) + '\n'
