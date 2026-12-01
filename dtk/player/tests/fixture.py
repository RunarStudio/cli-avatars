"""A made-up song folder as `dtk process` writes it, built with the stdlib: 120 BPM, 6 bars, clicks on the drum stem."""
from __future__ import annotations

import contextlib
import io
import json
import math
import wave
from array import array
from pathlib import Path

from dtk.core.__main__ import main as core

SR, BPM, OFFSET, BARS = 44100, 120, 0.5, 6
BEAT = 60 / BPM
SONG_ID = "5" * 64


def hits() -> list[dict]:
    """Kick on 1 and 3, snare on 2 and 4, hi-hat on every 8th."""
    out = []
    for b in range(BARS * 4):
        t = OFFSET + b * BEAT
        out.append({"time": round(t, 4), "piece": "kick" if b % 2 == 0 else "snare", "velocity": 110})
        out += [{"time": round(t + h * BEAT / 2, 4), "piece": "hihat_closed", "velocity": 90} for h in (0, 1)]
    return out


def _wav(path: Path, sound) -> None:
    n = int((OFFSET + BARS * 4 * BEAT + 1) * SR)
    data = array("h", bytes(2 * n))
    for i, v in sound(n):
        data[i] = max(-32767, min(32767, data[i] + int(v * 32767)))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def _clicks(n):
    """Short bursts (under 15 ms), so every hit is a clean onset."""
    for t in sorted({h["time"] for h in hits()}):
        i0 = round(t * SR)
        for k in range(int(0.015 * SR)):
            yield i0 + k, 0.8 * math.sin(2 * math.pi * 1000 * k / SR) * math.exp(-k / (0.003 * SR))


def _tone(freq, amp):
    return lambda n: ((k, amp * math.sin(2 * math.pi * freq * k / SR)) for k in range(n))


def make_song(library: Path) -> Path:
    """Writes `<library>/<SONG_ID>/` with the 4 stems, score, tempo map, beats, lyrics and meta; returns it."""
    song = Path(library) / SONG_ID
    (song / "stems").mkdir(parents=True, exist_ok=True)
    _wav(song / "stems" / "drums.wav", _clicks)
    _wav(song / "stems" / "bass.wav", _tone(55, 0.3))
    _wav(song / "stems" / "vocals.wav", _tone(440, 0.2))
    _wav(song / "stems" / "other.wav", _tone(220, 0.1))
    beats = [OFFSET + b * BEAT for b in range(BARS * 4)]
    (song / "events.json").write_text(json.dumps({"hits": hits()}))
    (song / "beats.json").write_text(json.dumps({"beats": beats, "downbeats": beats[::4]}))
    with contextlib.redirect_stdout(io.StringIO()):
        core(["score", str(song / "events.json"), str(song / "beats.json"), "-o", str(song), "--title", "synthetic"])
    words = [("one", 0), ("two", 1), ("three", 2), ("four", 3), ("five", 4), ("six", 5), ("seven", 6), ("eight", 7)]
    lines = [[{"w": w, "t": round(OFFSET + b * BEAT, 2), "e": round(OFFSET + (b + 0.8) * BEAT, 2)} for w, b in words[i:i + 4]] for i in (0, 4)]
    (song / "lyrics.json").write_text(json.dumps([{"t": ws[0]["t"], "e": ws[-1]["e"], "words": ws} for ws in lines]))
    (song / "meta.json").write_text(json.dumps({"source": "synthetic.mp3", "stages": {}}))
    return song
