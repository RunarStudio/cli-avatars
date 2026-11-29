"""WALK-PLATES evidence: the Apothecary pile from ``shot_room_align`` with four avatars walking across it.

The walks are scripted on a fake clock, so every run grabs the same frame. Made-up data, no CLI, no network.

    xvfb-run -a -s "-screen 0 1366x768x24" python tools/shot_walk_plates.py <out.png>
"""

from __future__ import annotations

import importlib.util
import shutil
import sys
import time
from pathlib import Path

_SPEC = importlib.util.spec_from_file_location("shot_room_align", Path(__file__).with_name("shot_room_align.py"))
base = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(base)

from cli_avatars.app import cues, dungeon_nav, inside_roster, status_ink  # noqa: E402
from cli_avatars.app.session_rooms import APOTHECARY  # noqa: E402
from cli_avatars.sprites.registry import REGISTRY, load_sprites  # noqa: E402

FRAMES, GRAB = 80, 40
# Walker: (start, end) offsets from the pile's middle, in sprite heights.
WALKS = {"b1c2d3e4": ((-3.0, -0.1), (3.0, -0.1)), "b5c6d7e8": ((3.0, 0.1), (-3.0, 0.1)),
         "b9c0d1e2": ((-0.4, -1.8), (-0.4, 1.8)), "b3c4d5e6": ((2.4, 1.2), (-2.4, -1.0))}


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "walk-plates.png")
    cues.play = lambda _app, _name: None
    load_sprites(REGISTRY)
    stage = base.Stage()
    clock = {"now": 2_000_000_000.0}

    def tick(frames: int) -> None:
        for _ in range(frames):
            clock["now"] += 0.05
            stage.book._now = clock["now"]
            stage.book.draw_inside()
            status_ink.sweep(stage.book)
            dungeon_nav.paint(stage.book)
            stage.root.update()

    tick(40)
    stage.scene._camera.zoom = 2
    dungeon_nav.jump(stage.host, APOTHECARY)
    end = time.time() + 1.6
    while time.time() < end:  # the camera glide runs on real time
        stage.root.update()
        time.sleep(0.03)
    tick(32)
    script = {"frame": 0, "middle": None}
    place = inside_roster.Hall.place

    def walked(hall, spots, now):
        out = place(hall, spots, now)
        pile = [out[aid] for aid in WALKS if aid in out]
        if script["middle"] is None and pile:
            script["middle"] = (sum(p[0] for p in pile) / len(pile), sum(p[1] for p in pile) / len(pile))
        if script["middle"] is not None:
            t = script["frame"] / FRAMES
            for aid, (a, b) in WALKS.items():
                av = hall.book.app._inside.get(aid)
                if aid in out and av is not None:
                    out[aid] = tuple(script["middle"][i] + (a[i] + (b[i] - a[i]) * t) * av.ah for i in (0, 1))
        return out

    inside_roster.Hall.place = walked
    for frame in range(GRAB + 1):
        script["frame"] = frame
        tick(1)
    stage.grab().save(out)
    print(out)
    stage.root.destroy()


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(base._TMP, ignore_errors=True)
