"""DUNGEON-MAP.1: a vault's ``.dungeon/map.json``, the map's one declarative file. No Tk.

Schema 1: ``{"schema_version": 1, "corridors": {...}, "rooms": [...]}``. ``corridors`` sets ``room_place``'s rules;
``rooms`` is kept for room positions (a later step) and not read yet. No file: today's defaults. A missing or bad key
keeps its default, with one log line for the whole file; the file never stops the map from loading.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path

from cli_avatars.app import room_place as rp

PATH = ".dungeon/map.json"
MAX_BYTES = 64 * 1024
# key -> (lowest, highest) for numbers; max_len's lower bound is min_len
BOUNDS = {"width": (3, 9), "min_len": (3, 24), "max_len": (3, 24), "room_gap": (0, 8)}
LEVELS = ("project", "task")


def load(root: Path | str) -> rp.Corridors:
    """The corridor rules of the vault at ``root``."""
    path = Path(root) / PATH
    if not path.is_file():
        return rp.Corridors()
    try:
        raw = json.loads(path.read_bytes()[:MAX_BYTES].decode("utf-8"))
    except (OSError, ValueError):
        raw = None
    block = raw.get("corridors") if isinstance(raw, dict) else None
    rules, fell = parse(block if isinstance(block, dict) else {})
    if not isinstance(block, dict):
        fell = ["the whole file"]
    if fell:
        logging.getLogger("cli_avatars.map").warning("%s: defaults for %s", PATH, ", ".join(fell))
    return rules


def parse(block: dict) -> tuple[rp.Corridors, list[str]]:
    """The rules from a ``corridors`` block and the keys that kept their default."""
    base, fell, out = rp.Corridors(), [], {}
    for key in ("width", "min_len", "room_gap"):
        value = _number(block.get(key), *BOUNDS[key])
        out[key] = getattr(base, key) if value is None else value
        if value is None:
            fell.append(key)
    raw = block.get("max_len")
    raw = dict.fromkeys(LEVELS, raw) if isinstance(raw, int) else raw if isinstance(raw, dict) else {}
    for level in LEVELS:
        value = _number(raw.get(level), out["min_len"], BOUNDS["max_len"][1])
        out[f"max_{level}"] = max(base.max_for(level), out["min_len"]) if value is None else value
        if value is None:
            fell.append(f"max_len.{level}")
    for key in ("allow_jog", "auto_reflow"):
        value = block.get(key)
        out[key] = value if isinstance(value, bool) else getattr(base, key)
        if not isinstance(value, bool):
            fell.append(key)
    return rp.Corridors(**out), fell


def _number(value: object, low: int, high: int) -> int | None:
    ok = isinstance(value, int) and not isinstance(value, bool) and low <= value <= high
    return value if ok else None
