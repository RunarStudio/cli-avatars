"""FORJA evidence: the Dungeon on a made-up vault with the camera on the Forja; a still, then frames of its loop.

Reuses ``shot_room_titles``' temporary vault, bots and data folder; no real session, CLI or board is read. Under Xvfb:

    xvfb-run -a -s "-screen 0 1600x1000x24" python tools/shot_forge.py <out-dir> [frames] [zoom] [chaos]

With ``chaos`` the run goes calm, a failed start check (chaos), the check passing again (calm), with the pointer
over the room; ``cues.tsv`` lists each cue and the second it played, for a sound track.
"""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import shot_room_titles as base  # noqa: E402


def main() -> None:
    from PIL import ImageGrab

    from cli_avatars.app import forge, forge_art, forge_view, map_doors

    from types import SimpleNamespace

    from cli_avatars.app import cues

    out = Path(sys.argv[1] if len(sys.argv) > 1 else "forge")
    frames = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    chaos = len(sys.argv) > 4
    out.mkdir(parents=True, exist_ok=True)
    app = base.stage()
    base.settle(app, 6.0)
    scene = app.dungeon.scene
    painter = scene._rooms_painter
    room = forge.room(painter.layout)
    if len(sys.argv) > 3:
        from cli_avatars.app import dungeon_nav

        dungeon_nav.jump(app, room["name"])
    base.settle(app, 2.0)

    def grab(path: Path, box=None) -> None:
        x, y = app.root.winfo_rootx(), app.root.winfo_rooty()
        full = (x, y, x + app.root.winfo_width(), y + app.root.winfo_height())
        ImageGrab.grab(bbox=box or full, xdisplay=os.environ.get("DISPLAY")).save(path)

    grab(out / "forja.png")
    x0, y0, s = painter._corner()
    wx, wy, w, h = forge_art.box_at(room)
    sx, sy = scene.winfo_rootx(), scene.winfo_rooty()
    box = (int(sx + x0 + (wx - 12) * s), int(sy + y0 + (wy - 6) * s), int(sx + x0 + (wx + w + (90 if chaos else 12)) * s),
           int(sy + y0 + (wy + h + 40) * s))
    print("box", box, "scale", s)
    spots = {n: b for n, b in map_doors.boxes(painter.layout)}
    acts = {int(frames * 0.42): "forge:bellows", int(frames * 0.7): "forge:embers"}
    report = {int(frames * 0.22): "fail", int(frames * 0.66): "ok"} if chaos else {}
    played = []
    start = time.time()
    if chaos:
        acts = {}
        cues._player = lambda name, _app: played.append(f"{time.time() - start:.3f}\t{name}")
        wx, wy = forge.px(room["origin"][0] + 9.5, room["origin"][1] + 7.6)  # the tip then falls below the room
        scene.event_generate("<Motion>", warp=True, x=int(x0 + wx * s), y=int(y0 + wy * s))
    for i in range(frames):
        if i in report:
            app._bootcheck_report = SimpleNamespace(checks=[SimpleNamespace(status=report[i])])
            print("report", i, report[i])
        if i in acts:
            b = spots[acts[i]]
            map_doors.open_at(app, x0 + (b[0] + b[2]) / 2 * s, y0 + (b[1] + b[3]) / 2 * s)
            print("act", i, acts[i])
        while time.time() < start + i / forge_view.FX_HZ:
            app.root.update()
            time.sleep(0.005)
        app.root.update()
        grab(out / f"f{i:03d}.png", box)
        print("step", i, getattr(app.places, "_life", None)._keys.get("forge", ("", -1))[1])
    (out / "cues.tsv").write_text("\n".join(played) + "\n", encoding="utf-8")
    app.root.destroy()


if __name__ == "__main__":
    main()
