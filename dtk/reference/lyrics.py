"""Lyrics with word timings from the separated vocal track.
Usage: python lyrics.py out/htdemucs/love-me/vocals.wav out/lyrics.json [model]
"""
import sys, json
from faster_whisper import WhisperModel

wav, out = sys.argv[1:3]
size = sys.argv[3] if len(sys.argv) > 3 else "medium"
model = WhisperModel(size, device="cpu", compute_type="int8")
# decode here: faster-whisper's own decoder breaks with PyAV 19
import soundfile as sf, numpy as np
from math import gcd
from scipy.signal import resample_poly
x, sr = sf.read(wav, dtype="float32")
x = x.mean(axis=1) if x.ndim > 1 else x
g = gcd(sr, 16000)
audio = resample_poly(x, 16000 // g, sr // g).astype(np.float32)
segs, info = model.transcribe(audio, language="en", word_timestamps=True, vad_filter=True,
                              condition_on_previous_text=False)
lines = []
for s in segs:
    words = [{"w": w.word.strip(), "t": round(w.start, 2), "e": round(w.end, 2)} for w in s.words if w.word.strip()]
    if words:
        lines.append({"t": words[0]["t"], "e": words[-1]["e"], "words": words})
        print(f"{words[0]['t']:7.2f}  {' '.join(w['w'] for w in words)}", flush=True)
json.dump(lines, open(out, "w", encoding="utf-8"), ensure_ascii=False)
print("lines", len(lines))
