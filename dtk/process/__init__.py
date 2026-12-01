"""DTK process: MP3 -> stems (Demucs) -> drum hits (ADTOF) -> beats (beat_this) -> score (dtk.core)."""
from .library import DEFAULT_LIBRARY, sha256_of, song_dir
from .mapping import ADTOF_PIECES, peaks_to_hits
from .pipeline import STAGES, Stage, process

__all__ = ["ADTOF_PIECES", "DEFAULT_LIBRARY", "STAGES", "Stage", "peaks_to_hits", "process", "sha256_of", "song_dir"]
