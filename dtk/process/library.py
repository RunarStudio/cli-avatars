"""Song library on disk: one folder per MP3, keyed by its SHA-256, with a meta.json."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

DEFAULT_LIBRARY = Path(__file__).resolve().parents[1] / "library"


def sha256_of(path) -> str:
    """Hex SHA-256 of a file's bytes."""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def song_dir(library, mp3) -> Path:
    """`<library>/<sha256 of mp3>/`, created."""
    d = Path(library) / sha256_of(mp3)
    d.mkdir(parents=True, exist_ok=True)
    return d


def find_link(library, key: str) -> Path | None:
    """The song folder a link (its `link_key`) was imported into, or None."""
    for meta in sorted(Path(library).glob("*/meta.json")):
        try:
            if key in json.loads(meta.read_text(encoding="utf-8")).get("links", ()):
                return meta.parent
        except (OSError, ValueError):
            continue
    return None


def read_meta(song: Path) -> dict:
    p = song / "meta.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {"stages": {}}


def write_meta(song: Path, meta: dict) -> None:
    (song / "meta.json").write_text(json.dumps(meta, indent=1), encoding="utf-8")
