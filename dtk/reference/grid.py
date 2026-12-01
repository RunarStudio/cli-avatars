"""Drum grid: ADTOF hits snapped to madmom bars, 16 steps per bar.
Usage: python grid.py out/htdemucs/love-me/drums.wav out/midi/drums.wav.txt out/grid.html
"""
import sys, json
import numpy as np
from madmom.features.downbeats import RNNDownBeatProcessor, DBNDownBeatTrackingProcessor

wav, hits_txt, out = sys.argv[1:4]
act = RNNDownBeatProcessor()(wav)
beats = DBNDownBeatTrackingProcessor(beats_per_bar=[4], fps=100)(act)  # [time, beat_in_bar]

downs = [t for t, b in beats if int(b) == 1]
# Tracker can count eighth notes as beats in some stretches, giving half-length bars.
# Real bar length = the longest common spacing; keep a downbeat only once a near-full bar has passed.
sp = np.diff(downs)
L = np.median(sp)
if L < 2.0:  # half bars: backbeat (snare on 2 and 4) only fits the double length
    L *= 2
kept = [downs[0]]
for t in downs[1:]:
    if t - kept[-1] >= 0.75 * L:
        kept.append(t)
downs = kept
bpm = 240 / np.median(np.diff(downs))  # 4 quarter notes per bar; beat tracker alone can report double time
NAMES = {35: "Bombo", 38: "Caja", 47: "Tom", 42: "Hi-hat", 49: "Plato"}
ORDER = [49, 42, 47, 38, 35]
hits = [(float(t), int(n)) for t, n in (l.split() for l in open(hits_txt))]

bars = []
for i in range(len(downs) - 1):
    a, b = downs[i], downs[i + 1]
    step = (b - a) / 16
    grid = {n: [0] * 16 for n in ORDER}
    for t, n in hits:
        if a - step / 2 <= t < b - step / 2 and n in grid:
            grid[n][min(15, round((t - a) / step))] = 1
    bars.append({"t": round(a, 2), "g": {NAMES[n]: grid[n] for n in ORDER}})

html = open(__file__.replace("grid.py", "grid_template.html"), encoding="utf-8").read()
html = html.replace("/*DATA*/", json.dumps({"bpm": round(bpm, 1), "bars": bars}))
open(out, "w", encoding="utf-8").write(html)
print(f"bpm {bpm:.1f}, compases {len(bars)}, primer compás en {downs[0]:.2f}s")
