"""CAMERA-FREE evidence: ``shot_you``'s Dungeon under Xvfb, driven by generated Tk events, on made-up data.

The keeper leaves the king's room (Orrin, the Moon forge) and the camera follows; a drag pans away and the camera
stays while the keeper still walks; a new click follows again and a wheel zoom ends it the same way.

    xvfb-run -a -s "-screen 0 1600x900x24" python tools/shot_camera_free.py <out-dir>

Writes ``camera-free.gif`` and ``camera-free.png`` (the frame after the drag).
"""

from __future__ import annotations

import importlib.util
import shutil
import sys
from pathlib import Path

_SPEC = importlib.util.spec_from_file_location("shot_you", Path(__file__).with_name("shot_you.py"))
base = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(base)

from cli_avatars.app import cues, dungeon_nav, inside_roster  # noqa: E402
from cli_avatars.app.av_roster import USER_ID  # noqa: E402
from cli_avatars.sprites.registry import REGISTRY, load_sprites  # noqa: E402


def walk(stage, film, room: str, text: str) -> None:
    floor = stage.plan().floor(room)
    stage.click(*stage.point(floor.centre()))
    film.shoot(1.0, text)


def drag(stage, film, start, by, text: str) -> None:
    x, y = start
    stage.cursor = stage.at(x, y)
    stage.scene.event_generate("<ButtonPress-1>", x=int(x), y=int(y))
    for k in range(1, 13):
        px, py = x + by[0] * k / 12, y + by[1] * k / 12
        stage.cursor = stage.at(px, py)
        stage.scene.event_generate("<B1-Motion>", x=int(px), y=int(py))
        film.shoot(base.STEP, text)
    stage.scene.event_generate("<ButtonRelease-1>", x=int(x + by[0]), y=int(y + by[1]))


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    out.mkdir(parents=True, exist_ok=True)
    cues.play = lambda _app, _name: None
    load_sprites(REGISTRY)
    stage = base.Stage()
    film = base.Film(stage, 0.7)
    hall = inside_roster.hall(stage.book)
    camera = stage.scene._camera
    dungeon_nav.jump(stage.host, "moon-forge")
    film.shoot(1.4, "The king's room: Orrin on his throne, your keeper on the floor")
    walk(stage, film, "glass-orchard", "Click a far room: the keeper walks and the camera follows it")
    w, h = int(stage.scene.winfo_width()), int(stage.scene.winfo_height())
    drag(stage, film, (w * 0.30, h * 0.80), (w * 0.30, -h * 0.25), "Drag the floor: the follow ends at once")
    stage.cursor = None
    pan = camera.pan
    film.shoot(1.6, "The keeper still walks; the camera stays where you dragged it")
    film.frames[-1].convert("RGB").save(out / "camera-free.png")
    print("drag held:", pan == camera.pan, USER_ID in hall._trips)
    walk(stage, film, "moon-forge", "Click the floor again: a new walk, a new follow")
    x, y = w * 0.70, h * 0.35
    stage.cursor = stage.at(x, y)
    film.keys = "wheel"
    stage.scene.event_generate("<ButtonPress-5>", x=int(x), y=int(y))
    film.shoot(0.2, "Zoom with the wheel: the follow ends again")
    pan, scale = camera.pan, camera.scale()
    film.keys = ""
    film.shoot(1.6, "Zoomed out at the pointer; the camera stays while the keeper walks")
    print("zoom held:", (pan, scale) == (camera.pan, camera.scale()), USER_ID in hall._trips)
    film.save(out / "camera-free.gif")
    stage.root.destroy()


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(base._TMP, ignore_errors=True)
