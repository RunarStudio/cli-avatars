"""NAMES-GLOW evidence: the real Dungeon window under Xvfb on made-up avatars spread over the rooms.

The camera zooms into one room and pans: names ride on their avatars and vanish with them; each avatar out of view
glows on the edge; one that needs you blinks green/blue. No CLI starts, no git runs, no network.

    xvfb-run -a -s "-screen 0 1600x900x24" python tools/shot_names_glow.py <out-dir>

Writes ``names-in-view.png``, ``glow-off-view.png``, ``pan.gif`` and ``blink.gif``.
"""

from __future__ import annotations

import importlib.util
import shutil
import sys
import time
from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("shot_status_colors", _ROOT / "tools" / "shot_status_colors.py")
shot = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(shot)

from cli_avatars.app import cues, dungeon_nav, edge_glow, inside_roster  # noqa: E402
from cli_avatars.app.room_floor import Plan  # noqa: E402
from cli_avatars.sprites.registry import REGISTRY, load_sprites  # noqa: E402

NAMES = ("Orrin", "Vessa", "Tamsin", "Bram", "Ilse")


def spread(stage) -> str:
    """One avatar per room, the first in the room the camera keeps; that room's name."""
    painter = stage.scene._rooms_painter
    plan = Plan.from_layout(painter.layout)
    hall = inside_roster.hall(stage.book)
    rooms = [name for name in plan.names() if not plan.floor(name).corridor]
    for (aid, _name, _start), room in zip(shot.AGENTS, rooms, strict=False):
        x, y = painter.to_canvas(*plan.floor(room).centre())
        hall.drop(aid, x, y, time.time())
    stage.tick(1.5)
    return rooms[0]


def scene_box(stage) -> tuple[int, int, int, int]:
    """The floor canvas in window pixels."""
    scene, root = stage.scene, stage.root
    x, y = scene.winfo_rootx() - root.winfo_rootx(), scene.winfo_rooty() - root.winfo_rooty()
    return x, y, x + scene.winfo_width(), y + scene.winfo_height()


def main() -> None:
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    cues.play = lambda _app, _name: None
    inside_roster.Hall.paint_user = lambda *_a: None
    shot.AGENTS = tuple((f"a{i}b2c3d4", name, 0) for i, name in enumerate(NAMES))
    load_sprites(REGISTRY)
    stage = shot.Stage()
    for aid in stage.agents:
        stage.set(aid, "idle")
    stage.set(shot.AGENTS[1][0], "busy")
    room = spread(stage)
    stage.grab().save(out / "names-in-view.png")

    dungeon_nav.jump(stage.host, room)
    stage.tick(0.6)
    stage.scene._camera.zoom_by(1)
    dungeon_nav.refresh(stage.view)
    stage.tick(0.6)
    stage.set(shot.AGENTS[3][0], "blocked")
    stage.tick(0.3)
    stage.grab().save(out / "glow-off-view.png")

    frames = []
    camera = stage.scene._camera
    box = scene_box(stage)
    for dx in [-24] * 10 + [24] * 20 + [-24] * 10:
        camera.move(dx, 0)
        dungeon_nav.refresh(stage.view)
        stage.tick(0.05)
        shown = stage.grab().crop(box)
        frames.append(shown.resize((shown.width * 3 // 5, shown.height * 3 // 5)).convert("P", palette=1, colors=255))
    frames[0].save(out / "pan.gif", save_all=True, append_images=frames[1:], duration=90, loop=0)

    glow = next(row[3] for row in stage.scene.__dict__["_edge_glow"] if row[3].needs)
    x0, y0 = box[0] + glow.x, box[1] + glow.y
    left = min(max(box[0], x0 - 120), box[2] - 240)
    top = min(max(box[1], y0 - 90), box[3] - 180)
    blink = []
    for _ in range(24):
        stage.tick(edge_glow.PERIOD_S / 12)
        shown = stage.grab().crop((left, top, left + 240, top + 180)).resize((720, 540), 0)
        blink.append(shown.convert("P", palette=1, colors=255))
    blink[0].save(out / "blink.gif", save_all=True, append_images=blink[1:], duration=200, loop=0)
    stage.root.destroy()


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(shot._TMP, ignore_errors=True)
