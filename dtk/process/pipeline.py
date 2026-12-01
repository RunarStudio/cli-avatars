"""Stage runner: each stage writes into the song folder and is skipped when its outputs exist."""
from __future__ import annotations

import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from . import stages
from .library import DEFAULT_LIBRARY, read_meta, song_dir, write_meta


@dataclass(frozen=True)
class Stage:
    """A named step `run(mp3, song) -> info dict` that writes `outputs` (paths relative to the song folder)."""
    name: str
    outputs: tuple[str, ...]
    run: Callable[[Path, Path], dict]


STAGES = (
    Stage("separate", tuple(f"stems/{s}.wav" for s in stages.STEMS), stages.separate),
    Stage("transcribe", ("events.json",), stages.transcribe),
    Stage("beats", ("beats.json",), stages.beats),
    Stage("score", ("score.alphatex", "score.mid", "tempo.json"), stages.score),
    Stage("lyrics", ("lyrics.json",), stages.lyrics),
)


def process(mp3, library=DEFAULT_LIBRARY, force: bool = False, stage_list=STAGES, log=print) -> Path:
    """Runs the missing stages for `mp3` and returns its song folder."""
    mp3 = Path(mp3)
    song = song_dir(library, mp3)
    meta = read_meta(song)
    meta.update(source=mp3.name, sha256=song.name)
    for k, v in stages.tags(mp3).items():
        meta.setdefault(k, v)
    for st in stage_list:
        done = st.name in meta["stages"] and all((song / o).exists() for o in st.outputs)
        if done and not force:
            log(f"{st.name}: cached")
            continue
        t0 = time.perf_counter()
        info = st.run(mp3, song) or {}
        meta["stages"][st.name] = {"seconds": round(time.perf_counter() - t0, 2), **info}
        write_meta(song, meta)
        log(f"{st.name}: {meta['stages'][st.name]['seconds']} s")
    write_meta(song, meta)
    return song
