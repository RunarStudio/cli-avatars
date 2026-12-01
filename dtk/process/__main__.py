"""CLI: python -m dtk.process <mp3 | song folder> [--library DIR] [--force]."""
from __future__ import annotations

import argparse
import time

from .library import DEFAULT_LIBRARY
from .pipeline import process


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="dtk process", description="MP3 -> stems, drum hits, beats and drum score")
    ap.add_argument("mp3", help="the MP3, or a song folder of the library to bring up to date")
    ap.add_argument("--library", default=str(DEFAULT_LIBRARY), help=f"song library folder (default {DEFAULT_LIBRARY})")
    ap.add_argument("--force", action="store_true", help="rerun every stage, ignoring the cache")
    a = ap.parse_args(argv)
    t0 = time.perf_counter()
    song = process(a.mp3, a.library, a.force)
    print(f"{song} ({time.perf_counter() - t0:.2f} s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
