"""Child process for ``test_names_glow``: the real Dungeon floor off-screen on made-up avatars. Exit 77 without a display.

    python tests/_names_glow_probe.py <repo root> <data dir>

Prints ``ok <check>`` per check; any failed check exits 1.
"""

import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _noflicker_probe as nf  # noqa: E402  # exits 77 without a display

from cli_avatars.app import cues, dungeon_nav, edge_glow, inside_roster  # noqa: E402
from cli_avatars.app.dungeon_camera import EASE_S  # noqa: E402
from cli_avatars.sprites.registry import REGISTRY, load_sprites  # noqa: E402

check, shot = nf.check, nf.shot


def off(stage, av) -> bool:
    size = (stage.scene.winfo_width(), stage.scene.winfo_height())
    return edge_glow.outside((av.x, av.y, av.x + av.aw, av.y + av.ah), size)


def glows(stage):
    return [row[3] for row in stage.scene.__dict__.get("_edge_glow", [])]


def main() -> None:
    cues.play = lambda _app, _name: None
    inside_roster.Hall.paint_user = lambda *_a: None
    load_sprites(REGISTRY)
    stage = shot.Stage()
    for aid in stage.agents:
        stage.set(aid, "idle")
    stage.tick(0.5)
    inside = stage.host._inside
    check("in view: plates, no glow", all(av._label_box for av in inside.values()) and not glows(stage),
          f"{[av._label_box for av in inside.values()]} {glows(stage)}")

    camera = stage.scene._camera
    camera.zoom, camera.pan = 3, (900, 500)
    dungeon_nav.refresh(stage.view)
    stage.tick(0.6)
    away = [aid for aid, av in inside.items() if off(stage, av)]
    plates = {aid: inside[aid]._label_box for aid in away}
    check("zoomed away: no plate on the edge", away and not any(plates.values()), f"{away} {plates}")
    shown = {aid for glow in glows(stage) for aid in glow.ids}
    check("zoomed away: one glow each way", set(away) <= shown and all(not g.needs for g in glows(stage)),
          f"{away} {glows(stage)}")

    stage.set(away[0], "blocked")
    keys = set()
    for _ in range(12):
        stage.tick(edge_glow.PERIOD_S / 12)
        keys |= {row[1] for row in stage.scene.__dict__["_edge_glow"] if row[3].needs}
    check("needs you: the glow blinks", len(keys) >= 3, str(keys))

    target = next(row for row in stage.scene.__dict__["_edge_glow"] if away[0] in row[3].ids)
    lead = target[3].ids[0]
    box = stage.scene.bbox(target[0])
    stage.host._nav = {"part": None, "last": ((box[0] + box[2]) / 2, (box[1] + box[3]) / 2)}
    dungeon_nav.release(stage.host, "click")
    stage.tick(EASE_S + 0.4)
    check("a click on the glow brings the avatar into view", not off(stage, inside[lead]),
          f"{lead} {inside[lead].x} {inside[lead].y}")
    stage.root.destroy()


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(shot._TMP, ignore_errors=True)
