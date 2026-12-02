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
    segments, info = model.transcribe(_mono_16k(song / "stems" / "vocals.wav"), word_timestamps=True,
                                      vad_filter=True, condition_on_previous_text=False)
    lines = lyric_lines(segments)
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


def lyric_lines(segments) -> list[dict]:
    """Whisper segments -> `[{"t", "e", "words": [{"w", "t", "e"}]}]`, one line per segment with words."""
    lines = []
    for s in segments:
        words = [{"w": w.word.strip(), "t": round(w.start, 2), "e": round(w.end, 2)} for w in s.words or () if w.word.strip()]
        if words:
            lines.append({"t": words[0]["t"], "e": words[-1]["e"], "words": words})
    return lines
