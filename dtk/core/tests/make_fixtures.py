"""Writes the synthetic golden fixtures: made-up grooves, no real songs.

Run from the repo root: python -m dtk.core.tests.make_fixtures
Each fixture: events.json, beats.json, expected.grid (the intended hits); the golden
score.alphatex is written by the tests with DTK_UPDATE_GOLDEN=1.
"""
from __future__ import annotations

import json
import random
from pathlib import Path

HERE = Path(__file__).parent / "fixtures"
VEL = {"kick": 110, "snare": 100, "hihat_closed": 80}

ROCK = {"hihat_closed": "x.x. x.x. x.x. x.x.", "snare": ".... x... .... x...", "kick": "x... .... x.x. ...."}
ROCK_CRASH = dict(ROCK, crash="x... .... .... ....", hihat_closed=".... x.x. x.x. x.x.")
HATS16 = {"hihat_closed": "xxxx xxxx xxxx xxxx", "snare": ".... x... .... x...", "kick": "x... ..x. x... ...."}
SHUFFLE = {"hihat_closed": "x.x x.x x.x x.x", "snare": "... x.. ... x..", "kick": "x.. ..x x.. ..."}
MIXED = {"hihat_closed": "x.x x.x x.x. x.x.", "snare": "... x.. .... x...", "kick": "x.. ... x.xx ...."}
FILL = {"snare": "xxxx .... .... ....", "tom_high": ".... xx.x .... ....", "tom_mid": ".... ..x. xxx. ....",
        "tom_low": ".... .... ...x xxxx", "kick": "x... x... x... x..."}
OPEN = {"hihat_closed": "x.x. x.x. x.x. x...", "hihat_open": ".... .... .... ..x.", "snare": ".... x... .... x...",
        "kick": "x... .... x.x. ...."}

FIXTURES = {
    "rock": dict(bpm=120, bars=[ROCK_CRASH, ROCK, ROCK, ROCK], jitter=0.005),
    "hats16": dict(bpm=96, bars=[HATS16, HATS16], jitter=0.005),
    "shuffle": dict(bpm=90, bars=[SHUFFLE, SHUFFLE, MIXED], jitter=0.005),
    "tomfill": dict(bpm=110, bars=[ROCK, FILL, dict(ROCK_CRASH, hihat_closed=".... x.x. x.x. x.x.")], jitter=0.005),
    "pickup": dict(bpm=100, bars=[{"snare": "xxxx"}, ROCK_CRASH, ROCK], jitter=0.005, pickup=True),
    "drift": dict(bpm=100, bars=[ROCK] * 8, jitter=0.005, drift=0.03),
    "jitter": dict(bpm=110, bars=[ROCK_CRASH, ROCK, OPEN, ROCK], jitter=0.020),
    "flam": dict(bpm=100, bars=[OPEN, ROCK], jitter=0.0, flam=0.025, double=0.012),
}


def build(spec: dict, seed: int):
    """(true hits, input hits, beats, downbeats, expected grid lines)."""
    rnd = random.Random(seed)
    bars = spec["bars"]
    n = sum(len(next(iter(b.values())).split()) for b in bars)
    drift = spec.get("drift", 0.0)
    times = [0.5]
    for k in range(n):
        bpm = spec["bpm"] * (1 - drift + 2 * drift * k / max(n - 1, 1))
        times.append(times[-1] + 60 / bpm)
    truth, hits, downbeats, grid, k = [], [], [], [], 0
    for b, bar in enumerate(bars):
        downbeats.append(times[k])
        width = len(next(iter(bar.values())).split())
        for piece, pat in bar.items():
            for j, cell in enumerate(pat.split()):
                dur = times[k + j + 1] - times[k + j]
                for i, c in enumerate(cell):
                    if c == "x":
                        t = times[k + j] + dur * i / len(cell)
                        truth.append((t, piece))
                        hits.append({"time": round(t + rnd.uniform(-spec["jitter"], spec["jitter"]), 4),
                                     "piece": piece, "velocity": VEL.get(piece, 100)})
                        if spec.get("flam") and piece == "snare":
                            hits.append({"time": round(t - spec["flam"], 4), "piece": "snare", "velocity": 40})
                        if spec.get("double") and piece == "kick":
                            hits.append({"time": round(t + spec["double"], 4), "piece": "kick", "velocity": 60})
        k += width
    order = ["crash", "ride", "hihat_open", "hihat_closed", "tom_high", "tom_mid", "snare", "tom_low", "kick"]
    for b, bar in enumerate(bars):
        for piece in order:
            if piece in bar:
                grid.append(f"{b} {piece:<12} {bar[piece]}")
    beats = times[:-1]
    if spec.get("pickup"):
        beats, downbeats = beats[1:], downbeats[1:]
    hits.sort(key=lambda h: h["time"])
    return truth, hits, beats, downbeats, grid


def main():
    for seed, (name, spec) in enumerate(FIXTURES.items()):
        _, hits, beats, downbeats, grid = build(spec, seed)
        d = HERE / name
        d.mkdir(parents=True, exist_ok=True)
        (d / "events.json").write_text(json.dumps({"hits": hits}, indent=0) + "\n")
        (d / "beats.json").write_text(json.dumps({"beats": [round(t, 4) for t in beats],
                                                  "downbeats": [round(t, 4) for t in downbeats]}) + "\n")
        (d / "expected.grid").write_text("\n".join(grid) + "\n")


if __name__ == "__main__":
    main()
