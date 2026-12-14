"""YOU-ON-MAP.3: the skin your own avatar wears on the Dungeon floor, kept in ``ui/you_skin.json``. No Tk.

``keeper`` is the original, drawn in code (``you_art``); any other name is a loaded sheet of the skins list, shown
in the keeper's 40x40 box with its feet on the same floor row: its idle and walk rows, the idle one lower to sit.
A sheet that is gone falls back to the keeper.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path

from cli_avatars.app import you_art as art

KEEPER = "keeper"
STORE = ("ui", "you_skin.json")
IDLE, WALK, SIT = "idle", "walk", "sit"
_STATUS = {IDLE: "idle", WALK: "busy", SIT: "idle"}
SIT_DROP = 3  # a seated sheet skin: its idle frame set down on the seat
_NAME = re.compile(r"^[a-z][a-z0-9_]{0,31}$")


def _registry():
    from cli_avatars.sprites.registry import REGISTRY

    return REGISTRY


def skins() -> list[str]:
    """The keeper, then every skin of the picker's list."""
    registry = _registry()
    names = registry.list_sheets() if registry is not None else []
    return [KEEPER] + [n for n in names if not re.search(r"_h\d+$", n) and not registry.is_subagent_skin(n)]


def load(directory: Path | str) -> str:
    """The saved skin; the keeper when missing or bad."""
    try:
        name = json.loads(Path(directory).joinpath(*STORE).read_text(encoding="utf-8"))["skin"]
    except (OSError, ValueError, KeyError, TypeError):
        return KEEPER
    return name if isinstance(name, str) and _NAME.match(name) else KEEPER


def save(directory: Path | str, skin: str) -> bool:
    if not isinstance(skin, str) or not _NAME.match(skin):
        return False
    path = Path(directory).joinpath(*STORE)
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_text(json.dumps({"skin": skin}), encoding="utf-8")
        os.replace(tmp, path)
        return True
    except OSError:
        return False


def frames(pose: str) -> tuple[int, int]:
    """``(frames a second, frames)`` of a pose."""
    return (8, 4) if pose == WALK else (2, 2)


def image(skin: str, pose: str, frame: int, scale: int, mirror: bool):
    """One frame of ``skin`` in the keeper's box at ``scale``."""
    from PIL import Image

    s = max(1, int(scale))
    registry = _registry()
    cell = registry.get_image(skin, _STATUS[pose], frame, mirror) if skin != KEEPER and registry is not None else None
    if cell is None:
        return art.keeper_frame(frame, pose == WALK, s, mirror, pose == SIT)
    cell = cell.convert("RGBA")
    box = cell.getbbox() or (0, 0, cell.width, cell.height)
    k = art.SIZE * s / max(1, cell.height)
    w, h = max(1, round(cell.width * k)), max(1, round(cell.height * k))
    out = Image.new("RGBA", (art.SIZE * s, art.SIZE * s), (0, 0, 0, 0))
    top = art.FEET * s + s - round(box[3] * k) + (SIT_DROP * s if pose == SIT else 0)
    out.alpha_composite(cell.resize((w, h), Image.NEAREST), ((out.width - w) // 2, top))
    return out
