"""DUNGEON-MAP.1: a vault's ``.dungeon/map.json``, the map's one declarative file. No Tk.

Schema 1: ``{"schema_version": 1, "corridors": {...}, "rooms": {...}}``. ``corridors`` sets ``room_place``'s rules.
No file: today's defaults. A missing or bad key keeps its default, with one log line for the whole file; the file
never stops the map from loading.
DUNGEON-MAP.5: ``rooms`` maps a room id (``project:<name>``, ``task:<slug>``) to a hand position ``"at": [u, v]`` and/or
``"size"``; a bad entry is skipped. ``save_rooms`` writes the block atomically and keeps the rest of the file.
"""

from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass
from pathlib import Path

from cli_avatars.app import room_place as rp

PATH = ".dungeon/map.json"
MAX_BYTES = 64 * 1024
# key -> (lowest, highest) for numbers; max_len's lower bound is min_len
BOUNDS = {"width": (3, 9), "min_len": (3, 24), "max_len": (3, 24), "room_gap": (0, 8)}
LEVELS = ("project", "task")
SIZES = ("S", "M", "L", "XL")
REACH = 400  # a hand position stays within this many tiles of the Atelier


@dataclass(frozen=True)
class Plan:
    """What the file says: the corridor rules and the hand-set rooms, ``((id, (u, v) or None, size or ""), ...)``."""

    rules: rp.Corridors = rp.Corridors()
    rooms: tuple = ()

    def pins(self) -> dict:
        return {rid: at for rid, at, _size in self.rooms if at is not None}

    def sizes(self) -> dict:
        return {rid: size for rid, _at, size in self.rooms if size}


def read(root: Path | str) -> Plan:
    """The rules and the hand-set rooms of the vault at ``root``."""
    raw = _raw(root)
    block = raw.get("rooms") if isinstance(raw, dict) else None
    rooms = []
    for rid, entry in sorted(block.items()) if isinstance(block, dict) else ():
        at = entry.get("at") if isinstance(entry, dict) else None
        at = tuple(at) if position_ok(at) else None
        size = entry.get("size") if isinstance(entry, dict) and entry.get("size") in SIZES else ""
        if isinstance(rid, str) and ":" in rid and (at or size):
            rooms.append((rid, at, size))
    return Plan(load(root), tuple(rooms))


def position_ok(at: object) -> bool:
    return isinstance(at, (list, tuple)) and len(at) == 2 and all(
        isinstance(n, int) and not isinstance(n, bool) and -REACH <= n <= REACH for n in at)


def stamp(root: Path | str) -> tuple | None:
    """The file's mtime and size, ``None`` without one: one stat, no read."""
    try:
        info = (Path(root) / PATH).stat()
    except OSError:
        return None
    return info.st_mtime_ns, info.st_size


def save_rooms(root: Path | str, rooms: dict) -> None:
    """Write ``rooms`` (id to ``{"at": [u, v], "size": "M"}``) as the file's ``rooms`` block, atomically."""
    raw = _raw(root)
    raw = raw if isinstance(raw, dict) else {}
    raw = {"schema_version": 1, **raw, "rooms": rooms}
    path = Path(root) / PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    temp.write_text(json.dumps(raw, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(temp, path)


def _raw(root: Path | str) -> object:
    try:
        return json.loads((Path(root) / PATH).read_bytes()[:MAX_BYTES].decode("utf-8"))
    except (OSError, ValueError):
        return None


def load(root: Path | str) -> rp.Corridors:
    """The corridor rules of the vault at ``root``."""
    if not (Path(root) / PATH).is_file():
        return rp.Corridors()
    raw = _raw(root)
    block = raw.get("corridors") if isinstance(raw, dict) else None
    rules, fell = parse(block if isinstance(block, dict) else {})
    if not isinstance(block, dict):
        fell = [] if isinstance(raw, dict) and "corridors" not in raw else ["the whole file"]  # a rooms-only file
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
