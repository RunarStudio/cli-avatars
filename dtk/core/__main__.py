"""CLI: python -m dtk.core score <events.json> <beats.json> -o <dir>."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from . import load_beats, load_hits, score_from, tempo_map, to_alphatex, to_midi


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m dtk.core")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sc = sub.add_parser("score", help="write score.alphatex, score.mid and tempo.json")
    sc.add_argument("events")
    sc.add_argument("beats")
    sc.add_argument("-o", "--out", required=True)
    sc.add_argument("--title", default="Drums")
    a = ap.parse_args(argv)

    score = score_from(load_hits(a.events), *load_beats(a.beats))
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "score.alphatex").write_text(to_alphatex(score, a.title.replace('"', "'")), encoding="utf-8")
    (out / "score.mid").write_bytes(to_midi(score))
    (out / "tempo.json").write_text(json.dumps(tempo_map(score), indent=1), encoding="utf-8")
    print(f"{len(score.bars)} bars, {len(score.hits())} hits -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
