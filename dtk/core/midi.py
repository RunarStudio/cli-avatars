"""Standard MIDI file writer (format 0, channel 10, GM drum map), tempo set where the score marks it."""
from __future__ import annotations

import struct

from .model import PIECES, Score
from .tempo import PPQ, bar_tempos

NOTE_TICKS = PPQ // 8


def _vlq(n: int) -> bytes:
    out = [n & 0x7F]
    while n > 0x7F:
        n >>= 7
        out.append(0x80 | (n & 0x7F))
    return bytes(reversed(out))


def to_midi(score: Score) -> bytes:
    """Score -> SMF bytes; tick 0 is the start of the first bar."""
    events: list[tuple[int, int, bytes]] = []  # (tick, order, data); order puts offs before ons
    tick, tempo = 0, None
    for bar, bpm in zip(score.bars, bar_tempos(score)):
        events.append((tick, 0, b"\xff\x58\x04" + bytes([len(bar.beats), 2, 24, 8])))
        if bpm != tempo:
            tempo = bpm
            events.append((tick, 1, b"\xff\x51\x03" + round(60e6 / bpm).to_bytes(3, "big")))
        for beat in bar.beats:
            for i, slot in enumerate(beat.slots):
                t = tick + PPQ * i // beat.division
                for piece, vel in slot.items():
                    note = PIECES[piece][1]
                    events.append((t, 3, bytes([0x99, note, vel])))
                    events.append((t + NOTE_TICKS, 2, bytes([0x89, note, 0])))
            tick += PPQ
    events.sort(key=lambda e: (e[0], e[1]))
    body, now = bytearray(), 0
    for t, _, data in events:
        body += _vlq(t - now) + data
        now = t
    body += b"\x00\xff\x2f\x00"
    return b"MThd" + struct.pack(">IHHH", 6, 0, 1, PPQ) + b"MTrk" + struct.pack(">I", len(body)) + bytes(body)
