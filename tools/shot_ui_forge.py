"""UI-FORGE evidence: the Dungeon as the main window on a made-up vault, then the Kanban window opened from Tasks.

Reuses ``shot_room_titles``' temporary vault, bots and data folder; no real session, CLI or board is read. Under Xvfb:

    xvfb-run -a -s "-screen 0 1600x1000x24" python tools/shot_ui_forge.py <out-dir>
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import shot_room_titles as base  # noqa: E402


def grab(top, out: Path) -> None:
    from PIL import ImageGrab

    x, y = top.winfo_rootx(), top.winfo_rooty()
    ImageGrab.grab(bbox=(x, y, x + top.winfo_width(), y + top.winfo_height()),
                   xdisplay=os.environ.get("DISPLAY")).save(out)
    print("wrote", out, top.winfo_width(), top.winfo_height())


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "ui-forge")
    out.mkdir(parents=True, exist_ok=True)
    app = base.stage()
    base.settle(app, 8.0)
    grab(app.root, out / "main.png")
    app.dungeon.show_center("tasks")
    top = app.dungeon._kanban
    top.geometry("1180x700+60+60")
    base.settle(app, 3.0)
    grab(top, out / "kanban.png")
    app.root.destroy()


if __name__ == "__main__":
    main()
