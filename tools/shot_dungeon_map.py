"""DUNGEON-MAP.1 evidence: the Dungeon on a made-up vault, with an optional ``.dungeon/map.json``, then one grab.

Reuses ``shot_room_titles``' temporary vault, bots and data folder. Under Xvfb, once per map file:

    xvfb-run -a -s "-screen 0 1600x1000x24" python tools/shot_dungeon_map.py <out.png> ['{"corridors": {...}}']
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_vault  # noqa: E402
import shot_room_titles as base  # noqa: E402


def main() -> None:
    from PIL import ImageGrab

    out = Path(sys.argv[1] if len(sys.argv) > 1 else "dungeon-map.png")
    if len(sys.argv) > 2:
        body, make = json.loads(sys.argv[2]), make_vault.make

        def with_map(root, *args):
            made = make(root, *args)
            (Path(root) / ".dungeon").mkdir(parents=True, exist_ok=True)
            (Path(root) / ".dungeon" / "map.json").write_text(json.dumps(body, indent=2), encoding="utf-8")
            return made

        make_vault.make = with_map
    app = base.stage()
    base.settle(app, 6.0)
    top = app.dungeon.win if hasattr(app.dungeon, "win") else app.root
    x, y = top.winfo_rootx(), top.winfo_rooty()
    ImageGrab.grab(bbox=(x, y, x + top.winfo_width(), y + top.winfo_height()),
                   xdisplay=os.environ.get("DISPLAY")).save(out)
    print("wrote", out)
    app.root.destroy()


if __name__ == "__main__":
    main()
