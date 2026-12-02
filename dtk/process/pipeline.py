"""Stage runner: each stage writes into the song folder and is skipped when its outputs exist at its current version."""
from __future__ import annotations

import shutil
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from . import stages
from .fetch import fetch_link, is_link, link_key
from .library import DEFAULT_LIBRARY, find_link, read_meta, song_dir, write_meta


@dataclass(frozen=True)
class Stage:
    """A named step `run(mp3, song) -> info dict` that writes `outputs` (paths relative to the song folder);
    `version` goes up when its code changes what it writes, `inputs` names the stages (or "mp3") it reads."""
    name: str
    outputs: tuple[str, ...]
    run: Callable[[Path, Path], dict]
    version: int = 1
    inputs: tuple[str, ...] = ()


STAGES = (
    Stage("separate", tuple(f"stems/{s}.wav" for s in stages.STEMS), stages.separate, 1, ("mp3",)),
    Stage("transcribe", ("events.json",), stages.transcribe, 1, ("separate",)),
    Stage("beats", ("beats.json",), stages.beats, 1, ("mp3",)),
    Stage("score", ("score.alphatex", "score.mid", "tempo.json"), stages.score, 3, ("transcribe", "beats")),  # 2: #49 tempo octave, 3: real bars from noisy downbeats
    Stage("lyrics", ("lyrics.json",), stages.lyrics, 2, ("separate",)),  # 2: no VAD, lines split at pauses, sung gaps refilled
)


def stale(meta: dict, stage_list=STAGES) -> list[str]:
    """Stages the entry ran at an older version (none recorded: 1), and the stages they feed."""
    out: list[str] = []
    for st in stage_list:
        ran = meta.get("stages", {}).get(st.name)
        if ran is not None and (ran.get("version", 1) < st.version or set(st.inputs) & set(out)):
            out.append(st.name)
    return out


def from_link(url: str, library, log=print, fetch=fetch_link) -> Path:
    """The song folder of a YouTube or Spotify link: the one it was imported into before, else its audio downloaded
    into a new one (kept there as the song's source)."""
    song = find_link(library, link_key(url))
    if song:
        log(f"song_id: {song.name}")
        log("download: cached")
        return song
    tmp = Path(library) / ".incoming" / uuid.uuid4().hex
    try:
        audio, info = fetch(url, tmp, log)
        song = song_dir(library, audio)
        log(f"song_id: {song.name}")
        audio.replace(song / audio.name)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    meta = read_meta(song)
    meta.update(source=audio.name, sha256=song.name, links=sorted(set(meta.get("links", [])) | set(info.pop("links"))))
    for k, v in info.items():
        meta.setdefault(k, v)
    write_meta(song, meta)
    return song


def process(src, library=DEFAULT_LIBRARY, force: bool = False, stage_list=STAGES, log=print, fetch=fetch_link) -> Path:
    """Runs the missing or stale stages for an MP3, a YouTube or Spotify link, or a song folder without its MP3;
    returns the song folder."""
    src = from_link(str(src), library, log, fetch) if is_link(src) else Path(src)
    if src.is_dir():
        song, meta = src, read_meta(src)
        mp3 = song / meta.get("source", "song.mp3")
    else:
        mp3, song = src, song_dir(library, src)
        meta = read_meta(song)
        meta.update(source=mp3.name, sha256=song.name)
        for k, v in stages.tags(mp3).items():
            meta.setdefault(k, v)
    redo = set(stale(meta, stage_list))
    for st in stage_list:
        done = st.name in meta["stages"] and all((song / o).exists() for o in st.outputs)
        if done and not force and st.name not in redo and not set(st.inputs) & redo:
            log(f"{st.name}: cached")
            continue
        if "mp3" in st.inputs and not mp3.is_file():
            raise FileNotFoundError(f"{st.name} needs the MP3: add it again")
        redo.add(st.name)
        t0 = time.perf_counter()
        info = st.run(mp3, song) or {}
        meta["stages"][st.name] = {"seconds": round(time.perf_counter() - t0, 2), "version": st.version, **info}
        write_meta(song, meta)
        log(f"{st.name}: {meta['stages'][st.name]['seconds']} s")
    write_meta(song, meta)
    return song
