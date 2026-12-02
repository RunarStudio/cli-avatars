"""Model glue for each stage; heavy imports stay inside the functions so a cached reopen loads none."""
from __future__ import annotations

import json
import shutil
import subprocess
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path

from .mapping import ADTOF_LABELS, peaks_to_hits

STEMS = ("drums", "bass", "other", "vocals")
ADTOF_FPS = 100
WHISPER_MODEL = "medium"
GAP_S = 2.0       # a pause this long between two words starts a new line
MAX_LINE_S = 8.0  # about 4 bars: longer lines split at their widest pause
SILENT_DB = -50   # a line whose vocal stem stays below this RMS is a whisper hallucination over silence
SUNG_DB = -30     # a stretch of REFILL_S without lines whose vocal stem is this loud is transcribed again
REFILL_S = 8.0
REFILL_PAD_S = 2.0  # context on each side: whisper got nothing from a clip cut exactly at the gap
# no VAD: with it whisper skipped whole sung verses inside a window (Cancion 1, 52-82 s)
WHISPER_KW = {"word_timestamps": True, "vad_filter": False, "condition_on_previous_text": False}


def _device() -> str:
    import torch
    return "cuda" if torch.cuda.is_available() else "cpu"


def _version(pkg: str) -> str:
    try:
        return version(pkg)
    except PackageNotFoundError:
        return "?"


def tags(mp3: Path) -> dict:
    """The file's title and artist tags (ID3), via ffprobe; empty when there are none or it cannot be read."""
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format_tags=title,artist", "-of", "json", str(mp3)],
                             capture_output=True, text=True, timeout=30).stdout
        found = json.loads(out or "{}").get("format", {}).get("tags", {})
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return {}
    return {k: found[k].strip() for k in ("title", "artist") if str(found.get(k, "")).strip()}


def _read(mp3: Path, samplerate: int, channels: int):
    """Decoded audio as a (channels, samples) float tensor, via ffmpeg; via PyAV where ffmpeg is not installed."""
    if shutil.which("ffmpeg"):
        from demucs.audio import AudioFile
        return AudioFile(mp3).read(streams=0, samplerate=samplerate, channels=channels)
    import av
    import numpy as np
    import torch
    rs = av.AudioResampler(format="fltp", layout="stereo", rate=samplerate)
    with av.open(str(mp3)) as f:
        frames = [out for frame in f.decode(audio=0) for out in rs.resample(frame)] + rs.resample(None)
        wav = torch.from_numpy(np.concatenate([fr.to_ndarray() for fr in frames], axis=1))
    return wav.mean(0, keepdim=True) if channels == 1 else wav  # mono as demucs makes it: the mean of both sides


def separate(mp3: Path, song: Path) -> dict:
    """Demucs htdemucs -> stems/{drums,bass,other,vocals}.wav."""
    import soundfile as sf
    import torch
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    dev = _device()
    model = get_model("htdemucs")
    model.eval()
    wav = _read(mp3, model.samplerate, model.audio_channels)
    ref = wav.mean(0)
    mean, std = ref.mean(), ref.std() + 1e-8
    with torch.no_grad():
        sources = apply_model(model, ((wav - mean) / std)[None], device=dev, split=True, overlap=0.25)[0]
    sources = sources * std + mean
    (song / "stems").mkdir(exist_ok=True)
    for name, src in zip(model.sources, sources):
        if name in STEMS:
            sf.write(song / "stems" / f"{name}.wav", src.clamp(-1, 1).T.numpy(), model.samplerate, subtype="PCM_16")
    return {"model": "htdemucs", "demucs": _version("demucs"), "torch": _version("torch"), "device": dev}


def transcribe(mp3: Path, song: Path) -> dict:
    """ADTOF Frame_RNN on the drum stem -> events.json."""
    from adtof_pytorch import FRAME_RNN_THRESHOLDS, PeakPicker, transcribe_to_midi

    dev = _device()
    act = transcribe_to_midi(song / "stems" / "drums.wav", song / "unused.mid", return_activations=True, device=dev)[0]
    peaks = PeakPicker(thresholds=FRAME_RNN_THRESHOLDS, fps=ADTOF_FPS).pick(act, labels=ADTOF_LABELS)[0]
    hits = peaks_to_hits(peaks, act, ADTOF_FPS)
    (song / "events.json").write_text(json.dumps({"source": "adtof-pytorch", "hits": hits}, indent=1), encoding="utf-8")
    return {"adtof_pytorch": _version("adtof-pytorch"), "device": dev, "hits": len(hits)}


def beats(mp3: Path, song: Path) -> dict:
    """beat_this (final0) on the full mix -> beats.json; madmom when beat_this is not installed."""
    try:
        from beat_this.inference import Audio2Beats
    except ImportError:
        return _beats_madmom(mp3, song)
    dev = _device()
    signal = _read(mp3, 22050, 1)[0].numpy()
    b, d = Audio2Beats("final0", device=dev)(signal, 22050)
    _write_beats(song, b, d, "beat_this")
    return {"tracker": "beat_this", "beat_this": _version("beat-this"), "device": dev, "beats": len(b)}


def _beats_madmom(mp3: Path, song: Path) -> dict:
    from madmom.features.downbeats import DBNDownBeatTrackingProcessor, RNNDownBeatProcessor

    rows = DBNDownBeatTrackingProcessor(beats_per_bar=[3, 4], fps=100)(RNNDownBeatProcessor()(str(mp3)))
    b, d = rows[:, 0], rows[rows[:, 1] == 1, 0]
    _write_beats(song, b, d, "madmom")
    return {"tracker": "madmom", "madmom": _version("madmom"), "beats": len(b)}


def _write_beats(song: Path, b, d, tracker: str) -> None:
    data = {"tracker": tracker, "beats": [round(float(t), 4) for t in b], "downbeats": [round(float(t), 4) for t in d]}
    (song / "beats.json").write_text(json.dumps(data), encoding="utf-8")


def score(mp3: Path, song: Path) -> dict:
    """dtk.core score -> score.alphatex, score.mid, tempo.json."""
    from dtk.core.__main__ import main
    main(["score", str(song / "events.json"), str(song / "beats.json"), "-o", str(song), "--title", mp3.stem])
    return {}


def lyrics(mp3: Path, song: Path) -> dict:
    """faster-whisper on the vocal stem -> lyrics.json: lines of words with start and end seconds."""
    from faster_whisper import WhisperModel

    model = WhisperModel(WHISPER_MODEL, device="auto", compute_type="int8")
    audio = _mono_16k(song / "stems" / "vocals.wav")
    segments, info = model.transcribe(audio, **WHISPER_KW)
    lines = refill(model, audio, [ln for ln in lyric_lines(segments) if _voiced(audio, ln)], info.language)
    (song / "lyrics.json").write_text(json.dumps(lines, ensure_ascii=False), encoding="utf-8")
    return {"model": f"faster-whisper {WHISPER_MODEL}", "faster_whisper": _version("faster-whisper"),
            "language": info.language, "lines": len(lines)}


def _mono_16k(wav: Path):
    """The stem as 16 kHz mono float32; decoded here because faster-whisper's own decoder breaks with PyAV 19."""
    from math import gcd

    import numpy as np
    import soundfile as sf
    from scipy.signal import resample_poly

    x, sr = sf.read(wav, dtype="float32")
    x = x.mean(axis=1) if x.ndim > 1 else x
    g = gcd(sr, 16000)
    return resample_poly(x, 16000 // g, sr // g).astype(np.float32)


def _rms_db(audio, t: float, e: float) -> float:
    """RMS in dBFS of the 16 kHz audio between t and e seconds."""
    import numpy as np

    x = audio[int(t * 16000):int(e * 16000) + 1]
    return 20 * np.log10(np.sqrt(np.mean(np.square(x))) + 1e-12) if len(x) else -240.0


def _voiced(audio, line: dict) -> bool:
    """True when the vocal stem has an RMS above SILENT_DB over the line's span."""
    return _rms_db(audio, line["t"], line["e"]) > SILENT_DB


def refill(model, audio, lines: list[dict], language: str) -> list[dict]:
    """Lines plus those of each sung stretch of REFILL_S or more without lines, transcribed again on its own:
    across a whole song whisper's decoding fallback sometimes drops a repeated chorus it gets on the clip."""
    end = len(audio) / 16000
    bounds = [0.0] + [x for ln in lines for x in (ln["t"], ln["e"])] + [end]
    out = list(lines)
    for a, b in zip(bounds[::2], bounds[1::2]):
        if b - a < REFILL_S or _rms_db(audio, a, b) <= SUNG_DB:
            continue
        at = max(0.0, a - REFILL_PAD_S)
        segments, _ = model.transcribe(audio[int(at * 16000):int((b + REFILL_PAD_S) * 16000)], language=language, **WHISPER_KW)
        for ln in lyric_lines(segments):
            ln = {"t": round(ln["t"] + at, 2), "e": round(ln["e"] + at, 2),
                  "words": [{**w, "t": round(w["t"] + at, 2), "e": round(w["e"] + at, 2)} for w in ln["words"]]}
            if a <= ln["t"] and ln["e"] <= b and _voiced(audio, ln):
                out.append(ln)
    return sorted(out, key=lambda ln: ln["t"])


def lyric_lines(segments) -> list[dict]:
    """Whisper segments -> `[{"t", "e", "words": [{"w", "t", "e"}]}]`: a segment's words, split at pauses of GAP_S
    and then at the widest pause until no line is longer than MAX_LINE_S."""
    lines = []
    for s in segments:
        words = [{"w": w.word.strip(), "t": round(w.start, 2), "e": round(w.end, 2)} for w in s.words or ()
                 if any(c.isalnum() for c in w.word)]
        run = []
        for w in words:
            if run and w["t"] - run[-1]["e"] >= GAP_S:
                lines += _fit(run)
                run = []
            run.append(w)
        lines += _fit(run)
    return lines


def _fit(words: list[dict]) -> list[dict]:
    """One line of these words, or several split at the widest pause (the middlemost of equals) while longer than MAX_LINE_S."""
    if not words:
        return []
    if len(words) == 1 or words[-1]["e"] - words[0]["t"] <= MAX_LINE_S:
        return [{"t": words[0]["t"], "e": words[-1]["e"], "words": words}]
    cut = max(range(1, len(words)), key=lambda i: (round(words[i]["t"] - words[i - 1]["e"], 1), -abs(2 * i - len(words))))
    return _fit(words[:cut]) + _fit(words[cut:])
