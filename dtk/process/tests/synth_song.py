"""Synthetic test song with known drums: `make <dir>` writes song.mid/song.mp3/truth.json; `eval <dir> <song folder>` prints F1.

Needs the pipeline venv (pretty_midi + pyfluidsynth, its bundled TimGM6mb GM soundfont) and ffmpeg.
"""
from __future__ import annotations

import json
import random
import subprocess
import sys
import tempfile
from pathlib import Path

BPM, BARS, START = 110, 13, 1.0
BEAT = 60 / BPM
KICK, SNARE, HAT, OPEN, CRASH, TOM_H, TOM_M, TOM_L = 36, 38, 42, 46, 49, 50, 47, 43
CHORDS = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]  # Am F C G


def groove() -> list[tuple[float, int, int]]:
    """(beat position, GM note, velocity) of the whole song."""
    out = []
    for bar in range(BARS):
        b0 = bar * 4
        last = bar == BARS - 1
        fill = bar % 4 == 3 and not last
        if bar in (0, 8) or last:
            out.append((b0, CRASH, 110))
        if last:
            out.append((b0, KICK, 115))
            continue
        for e in range(8 if not fill else 4):
            if not (bar in (0, 8) and e == 0):
                out.append((b0 + e / 2, OPEN if bar >= 8 and e == 7 else HAT, 90 if e % 2 == 0 else 70))
        for pos in (0, 2) + (() if fill else (2.5,) + ((3.5,) if bar % 2 else ())):
            out.append((b0 + pos, KICK, 112))
        out += [(b0 + 1, SNARE, 108)] + ([] if fill else [(b0 + 3, SNARE, 108)])
        if fill:
            for i, n in enumerate((SNARE, SNARE, TOM_H, TOM_H, TOM_M, TOM_M, TOM_L, TOM_L)):
                out.append((b0 + 2 + i / 4, n, 100))
    return out


def make(out: Path) -> None:
    import pretty_midi
    import soundfile as sf

    rng = random.Random(7)
    pm = pretty_midi.PrettyMIDI(initial_tempo=BPM)
    drums = pretty_midi.Instrument(0, is_drum=True, name="drums")
    bass = pretty_midi.Instrument(33, name="bass")
    pad = pretty_midi.Instrument(89, name="pad")
    sec = lambda beat: START + beat * BEAT
    for pos, note, vel in groove():
        t = round(sec(pos) + rng.uniform(-0.006, 0.006), 4)
        drums.notes.append(pretty_midi.Note(max(1, min(127, vel + rng.randint(-6, 6))), note, t, t + 0.1))
    for bar in range(BARS - 1):
        root, third, fifth = CHORDS[bar % 4]
        for e in range(8):
            n = root - 24 + (12 if e in (3, 7) else 0)
            bass.notes.append(pretty_midi.Note(95, n, sec(bar * 4 + e / 2), sec(bar * 4 + e / 2 + 0.45)))
        for n in (root, third, fifth):
            pad.notes.append(pretty_midi.Note(55, n, sec(bar * 4), sec(bar * 4 + 4)))
    pm.instruments += [drums, bass, pad]
    out.mkdir(parents=True, exist_ok=True)
    pm.write(str(out / "song.mid"))
    from dtk.core.events import piece_name
    hits = [{"time": n.start, "piece": piece_name(n.pitch), "velocity": n.velocity} for n in sorted(drums.notes, key=lambda n: n.start)]
    beats = [round(sec(b), 4) for b in range(BARS * 4)]
    (out / "truth.json").write_text(json.dumps({"hits": hits, "beats": beats, "downbeats": beats[::4]}, indent=1), encoding="utf-8")
    audio = pm.fluidsynth(fs=44100) * 0.8
    with tempfile.TemporaryDirectory() as tmp:
        sf.write(Path(tmp) / "song.wav", audio, 44100)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(Path(tmp) / "song.wav"), "-b:a", "192k",
                        str(out / "song.mp3")], check=True)
    print(f"{out / 'song.mp3'}: {len(audio) / 44100:.1f} s, {len(hits)} drum hits")


def evaluate(truth_dir: Path, song: Path) -> dict:
    """F1 per piece (50 ms) of events.json against truth.json, and beat F1 (70 ms)."""
    from dtk.core import f1, f1_per_piece, load_hits
    truth = json.loads((truth_dir / "truth.json").read_text(encoding="utf-8"))
    est_beats = json.loads((song / "beats.json").read_text(encoding="utf-8"))
    res = {p: round(v[2], 3) for p, v in f1_per_piece(load_hits(truth_dir / "truth.json"), load_hits(song / "events.json")).items()}
    res["beats"] = round(f1(truth["beats"], est_beats["beats"], 0.07)[2], 3)
    res["downbeats"] = round(f1(truth["downbeats"], est_beats["downbeats"], 0.07)[2], 3)
    return res


if __name__ == "__main__":
    if sys.argv[1:2] == ["make"] and len(sys.argv) == 3:
        make(Path(sys.argv[2]))
    elif sys.argv[1:2] == ["eval"] and len(sys.argv) == 4:
        print(json.dumps(evaluate(Path(sys.argv[2]), Path(sys.argv[3]))))
    else:
        sys.exit("usage: python -m dtk.process.tests.synth_song make <dir> | eval <dir> <song folder>")
