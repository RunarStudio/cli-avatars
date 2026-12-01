> Reference only: Daniel's working prototype (29-30/11/2026), added so the DTK work has the visual layout and pipeline structure to follow. Not wired into the DTK manager; audio, stems, lyrics and outputs are not included (copyrighted).

# Drum Tab Karaoke

Song → separated tracks → drum score + synced lyrics, in one local page with a mixer, speed control and karaoke.

Project note: `RuneIsaRaido/10 - Projects/Project - Drum Tab Karaoke.md` (vault).

## Setup (Windows, Python 3.13, NVIDIA GPU optional)

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python -m pip install torch torchaudio --index-url https://download.pytorch.org/whl/cu126
.\.venv\Scripts\python -m pip install demucs soundfile faster-whisper tf_keras~=2.21.0
$env:PYTHONUTF8='1'; .\.venv\Scripts\python -m pip install "git+https://github.com/MZehren/ADTOF"
```

## Run

```powershell
.\run.ps1 in\song.mp3                     # Demucs stems + ADTOF drum MIDI (~13 min, ADTOF runs on CPU)
.\.venv\Scripts\python lyrics.py out/htdemucs/song/vocals.wav out/lyrics.json
.\.venv\Scripts\python grid.py out/htdemucs/song/drums.wav out/midi/drums.wav.txt out/partitura.html
.\.venv\Scripts\python -m http.server 8765
```

Open http://localhost:8765/out/partitura.html

## Files

| File | Does |
|---|---|
| `run.ps1` | Demucs (4 stems) + ADTOF (drums → MIDI/hits) |
| `lyrics.py` | faster-whisper on the vocal stem, word timings |
| `grid.py` | Bars and tempo (madmom), hits on a 16th grid, writes the page |
| `grid_template.html` | The page: mixer, speed, Drum Learning / Music Mode, lyrics |

## Known quirks

- ADTOF needs `PYTHONUTF8=1` to install and `TF_USE_LEGACY_KERAS=True` + `tf_keras` to run (set in `run.ps1`).
- faster-whisper's decoder breaks with PyAV 19, so `lyrics.py` decodes the audio itself.
- The beat tracker sometimes counts eighth notes as beats; `grid.py` fixes the bar length.
- Song name `love-me` is hardcoded in `grid_template.html` (`SONG`) for now.
- `out/`, `in/` and audio are git-ignored: stems and songs are copyrighted.
