"""MCP-CREATE.1: what an avatar sprite sheet needs, read from the code that draws avatars, and a check of one sheet. No Tk.

Rows and names come from ``sprite_loader`` (``ROW_NAMES``, ``ANIM_ROW``) and frames are sliced by its ``SpriteSheet``, so
a sheet passes here exactly when the app finds every animation in it. Sheet paths stay inside ``vault.root`` or
``brain.root``; the image is read, never run.
"""

from __future__ import annotations

from pathlib import Path

import sprite_loader
from cli_avatars_mcp.admin import _config
from cli_avatars_mcp.vault_tools import _inside
from events import EventRejected
from vault import layout

MIN_CELL, MAX_CELL = 8, 256
MAX_SIDE = 4096
MAX_BYTES = 2 * 1024 * 1024


def requirements() -> dict:
    """The animation rows an avatar sheet needs, the sheet layout and the built-in skins."""
    from bots.roster import SKINS
    from cli_avatars.sprites.registry import SHEETS

    drawn = set(sprite_loader.ANIM_ROW.values())
    rows = [{"row": index, "name": name, "required": index in drawn,
             "statuses": [status for status, row in sprite_loader.ANIM_ROW.items() if row == index]}
            for index, name in enumerate(sprite_loader.ROW_NAMES)]
    rows.append({"row": len(rows), "name": "custom", "required": False, "statuses": []})
    frames = {name: (fw, fh) for name, _file, fw, fh in SHEETS}
    return {
        "animations": rows,
        "sheet": {
            "format": "PNG RGBA",
            "rows": max(drawn) + 1,
            "row_rule": "one row per animation, in the row order above; rows after the last required one are kept, "
                        "not drawn",
            "frame_rule": "frames left to right from column 0; a row ends at its first fully transparent cell; "
                          "at least 1 frame in each required row",
            "cell": f"frame_w x frame_h px, the same for every cell, {MIN_CELL} to {MAX_CELL} px",
            "size": "width = columns x frame_w, height = rows x frame_h, exactly",
            "background": "transparent",
            "max_bytes": MAX_BYTES,
            "max_side": MAX_SIDE,
        },
        "built_in_skins": [{"id": skin, "frame": "x".join(map(str, frames[skin])) if skin in frames else None}
                           for skin in SKINS],
    }


def required_names() -> list[str]:
    return [row["name"] for row in requirements()["animations"] if row["required"]]


def sheet_file(rel: str, config_path=None) -> tuple[Path, str]:
    """The sheet under ``vault.root``, else under ``brain.root``; which root it is in. Outside both: refused."""
    config = _config(config_path)
    roots = [(kind, root) for kind, root in (("vault", layout.root_from(config)), ("brain", layout.brain_from(config)))
             if root is not None and root.is_dir()]
    if not roots:
        raise EventRejected("missing")
    for kind, root in roots:
        _base, path = _inside(root, rel)
        if path.is_file():
            return path, kind
    raise EventRejected("missing")


def validate(sheet: str, frame_w: int, frame_h: int | None = None, *, config_path=None) -> dict:
    """Check one sheet as the app will slice it: size, cell grid, every required animation present."""
    frame_h = frame_w if frame_h is None else frame_h
    for value in (frame_w, frame_h):
        if isinstance(value, bool) or not isinstance(value, int) or not MIN_CELL <= value <= MAX_CELL:
            raise EventRejected("schema")
    if not isinstance(sheet, str) or not sheet.lower().endswith(".png"):
        raise EventRejected("schema")
    path, root = sheet_file(sheet, config_path)
    names = sprite_loader.ROW_NAMES
    out = {"ok": False, "sheet": sheet, "root": root, "cell": [frame_w, frame_h], "size": None, "grid": None,
           "rows": [], "missing": required_names(), "problems": []}
    from PIL import Image

    try:
        if path.stat().st_size > MAX_BYTES:
            out["problems"].append(f"over {MAX_BYTES} bytes")
            return out
        with Image.open(path) as image:
            fmt, size = image.format, image.size
            if fmt != "PNG" or max(size) > MAX_SIDE:
                out["problems"].append("not a PNG" if fmt != "PNG" else f"a side is over {MAX_SIDE} px")
                return out
            alpha = image.convert("RGBA").getchannel("A").getextrema()
        loaded = sprite_loader.SpriteSheet(str(path), frame_w=frame_w, frame_h=frame_h, scale=1.0)
    except (OSError, ValueError, Image.DecompressionBombError):
        out["problems"].append("not a PNG image")
        return out
    width, height = size
    out.update(size=[width, height], grid=[loaded.cols, loaded.rows])
    if width % frame_w:
        out["problems"].append(f"width {width} is not a whole number of {frame_w} px cells")
    if height % frame_h:
        out["problems"].append(f"height {height} is not a whole number of {frame_h} px cells")
    if alpha[0] > 0:
        out["problems"].append("no transparent pixel: the background must be transparent")
    out["rows"] = [{"row": r, "name": names[r] if r < len(names) else "custom", "frames": loaded.get_frame_count(r)}
                   for r in range(loaded.rows)]
    out["missing"] = [row["name"] for row in requirements()["animations"]
                      if row["required"] and loaded.get_frame_count(row["row"]) < 1]
    out["ok"] = not out["problems"] and not out["missing"]
    return out
