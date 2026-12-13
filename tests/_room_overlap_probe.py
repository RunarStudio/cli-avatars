"""Child process for ``test_room_overlap``: the whole Dungeon on a made-up vault with 8 idle bots in one group.
Exit 77 without a display.

    python tests/_room_overlap_probe.py <repo root>

Prints ``ok <check>`` per check; a failed check exits 1.
"""

import sys
import time
from pathlib import Path

sys.path.insert(0, sys.argv[1])
sys.path.insert(0, str(Path(sys.argv[1]) / "tools"))
try:
    import tkinter as tk

    tk.Tk().destroy()
except Exception:
    raise SystemExit(77)

import shot_room_titles as shot  # noqa: E402
from cli_avatars.app import inside_roster, nameplates  # noqa: E402

FRAMES, GAP_S = 24, 0.25


def hit(a, b) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def main() -> None:
    app = shot.stage()
    shot.settle(app, 3.0)
    scene = app.dungeon.scene
    hall = inside_roster.hall(app.places)
    plan = hall.plan()
    bad: dict[str, list] = {k: [] for k in ("bots_stand_in_rooms", "plates_apart", "plates_off_the_hud",
                                           "plates_off_other_sprites", "signs_off_sprites", "hidden_plates_counted",
                                           "one_room_title_kept", "title_off_sprites_and_signs")}
    titles = set()
    was: dict = {}
    for frame in range(FRAMES):
        shot.settle(app, GAP_S)
        inside = app._inside
        at = {aid: scene.bbox(av.spr_id) for aid, av in inside.items() if av.spr_id}
        sprites = {aid: nameplates.body(b[0], b[1], b[2] - b[0], b[3] - b[1]) for aid, b in at.items()
                   if b == was.get(aid)}  # standing still
        was = at
        plates = {aid: scene.bbox(av.lbl_id) for aid, av in inside.items()
                  if av.lbl_id and scene.itemcget(av.lbl_id, "text")}
        signs = [scene.bbox(i) for i in scene.find_withtag("door-sign")]
        hud = signs + [scene.bbox(i) for i in scene.find_withtag("door-plaque")]
        for aid in inside:
            floor = plan.floor(hall.room_of(aid))
            if floor is None or floor.corridor:
                bad["bots_stand_in_rooms"].append((aid, hall.room_of(aid)))
        names = sorted(plates)
        bad["plates_apart"] += [(frame, a, b) for i, a in enumerate(names) for b in names[i + 1:]
                                if hit(plates[a], plates[b])]
        bad["plates_off_the_hud"] += [(frame, a, box) for a in names for box in hud if hit(plates[a], box)]
        bad["plates_off_other_sprites"] += [(frame, a, b) for a in names for b in sprites
                                            if a != b and hit(plates[a], sprites[b])]
        bad["signs_off_sprites"] += [(frame, aid, box) for box in signs for aid in sprites if hit(box, sprites[aid])]
        title = scene.find_withtag("room-title")
        titles.add((title, tuple(scene.itemcget(i, "image") for i in title)))
        if len(title) != 1 or len(titles) != 1:
            bad["one_room_title_kept"].append((frame, title, len(titles)))
        box = scene.bbox(title[0]) if title else None
        clear = (box[0] + 7, box[1] + 7, box[2] - 7, box[3] - 7) if box else (0, 0, 0, 0)  # without its glow
        bad["title_off_sprites_and_signs"] += [(frame, clear, b) for b in [*signs, *at.values()] if hit(clear, b)]
        hidden = len(inside) - len(plates)
        more = sum(int(scene.itemcget(i, "text").lstrip("+")) for i in scene.find_withtag("plate-more"))
        if hidden != more:
            bad["hidden_plates_counted"].append((frame, hidden, more))
    failed = False
    for name, rows in bad.items():
        if rows:
            failed = True
            print(f"FAIL {name} {len(rows)} {rows[:4]}")
        else:
            print(f"ok {name}")
    app.root.destroy()
    raise SystemExit(1 if failed else 0)


main()
