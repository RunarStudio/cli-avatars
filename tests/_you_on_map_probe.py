"""Child process for ``test_you_on_map``: the open app on a fixture vault. Your avatar is dragged across the Atelier,
uses its four objects, changes skin; the map editor on, none of it answers. Exit 77 without Tk.

    python tests/_you_on_map_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1. HOME and the data folder are temporary (set by the test).
"""

import json
import os
import socket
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

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
    probe.bind(("127.0.0.1", 0))
    os.environ["CLI_AVATARS_PORT"] = str(probe.getsockname()[1])

import make_vault  # noqa: E402
from cli_avatars.app import cues, first_run, map_editor_view, room_objs, room_objs_art, room_objs_view  # noqa: E402
from cli_avatars.app import shell  # noqa: E402
from cli_avatars.app import main as app_main  # noqa: E402
from cli_avatars.app import you_hand, you_skin, you_view  # noqa: E402
from cli_avatars.app.av_roster import USER_ID  # noqa: E402
from cli_avatars.app.inside_roster import hall as hall_of  # noqa: E402

work = Path(sys.argv[2])
work.mkdir(parents=True)
data = Path(os.environ["CLI_AVATARS_DATA_DIR"])
data.mkdir(parents=True, exist_ok=True)
Path(os.environ["HOME"]).mkdir(parents=True, exist_ok=True)
vault = work / "vault"
make_vault.make(vault, "small", 7)
config = work / "config.json"
config.write_text(json.dumps({"vault": {"root": str(vault)}, "desktop": {"bootcheck": False}}), encoding="utf-8")
shell.CONFIG_PATH = config
room_objs.BOT_KINDS = ()  # the bots' turns are test_you_on_map.Bots'
played = []
cues._player = lambda name, _app: name.startswith("obj-") and played.append(name)


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def pump(seconds: float = 0.2) -> None:
    end = time.time() + seconds
    while time.time() < end:
        app.root.update()
        time.sleep(0.02)


def until(done, seconds: float = 25.0) -> bool:
    end = time.time() + seconds
    while time.time() < end and not done():
        pump(0.1)
    return bool(done())


def mouse(kind: str, x: float, y: float) -> None:
    scene.event_generate(kind, x=int(x), y=int(y))


def click(x: float, y: float) -> None:
    mouse("<ButtonPress-1>", x, y)
    mouse("<ButtonRelease-1>", x, y)
    pump(0.1)


def click_until(point, done) -> None:
    """Click ``point`` until ``done``: a bot wandering over it takes a click."""
    for _try in range(6):
        click(*point)
        if done():
            return
        pump(1.0)


def drag_keeper(x: float, y: float) -> int:
    """Drag your avatar to canvas ``(x, y)``; the ghost pieces seen on the way."""
    a, b, c, d = you._box
    x0, y0 = (a + c) / 2, (b + d) / 2
    mouse("<ButtonPress-1>", x0, y0)
    for i in range(1, 7):
        mouse("<B1-Motion>", x0 + (x - x0) * i / 6, y0 + (y - y0) * i / 6)
        pump(0.02)
    seen = len(scene.find_withtag(you_hand.GHOST))
    mouse("<ButtonRelease-1>", x, y)
    pump(0.1)
    return seen


def middle(obj) -> tuple[float, float]:
    """A drawn pixel of ``obj``: the middle of its sprite."""
    x, y, scale = objs.boxes[obj.oid]
    sprite = room_objs_art.frame(obj.kind, room_objs.IDLE, 0)
    a, b, c, d = sprite.image.getbbox()
    return x + ((a + c) / 2 - sprite.ax) * scale, y + ((b + d) / 2 - sprite.ay) * scale


def arrived() -> bool:
    return USER_ID not in hall._trips


first_run.vault_start(data, config)
app = shell.OverlayApp()
app_main._open_atelier(app, data)
pump(1.5)
view = app.dungeon
scene = view.scene
view.show_center("dungeon")
pump(1.0)
book = app.places
hall = hall_of(book)
you = you_view.view_for(book)
objs = room_objs_view.view_for(book)
painter = scene._rooms_painter
plan = hall.plan()
floor = plan.floor("Atelier")

# your avatar starts in the Atelier's middle, the room in view
you.room, you.feet = "Atelier", floor.centre()
hall._sent[USER_ID] = "Atelier"
hall._trips.pop(USER_ID, None)
x, y = painter.to_canvas(*floor.centre())
scene._camera.move(round(scene.winfo_width() / 2 - x), round(scene.winfo_height() / 2 - y))
painter.paint(scene)
pump(0.5)

by_kind = {o.kind: o for o in objs.objs}
check("four_objects_on_the_floor", set(by_kind) == set(room_objs.KINDS)
      and len(scene.find_withtag(room_objs_view.TAG)) == 4, (sorted(by_kind), scene.find_withtag(room_objs_view.TAG)))
check("quiet_until_used", played == [], played)

# a click on your avatar is still the select
a, b, c, d = you._box
click((a + c) / 2, (b + d) / 2)
check("a_click_on_the_avatar_selects_it", you.selected and arrived())
click((a + c) / 2, (b + d) / 2)

# drag it to a free floor tile: a ghost on the way, the camera stays, it walks there and the spot is kept
camera = scene._camera.saved()
spot = (floor.u0 + 6.5, floor.v0 + 6.0)
seen = drag_keeper(*painter.to_canvas(*spot))
check("dragging_shows_where_it_will_go", seen == 2, seen)
check("the_drag_does_not_pan_the_floor", scene._camera.saved() == camera or scene._camera.following())
check("the_drop_walks_it_there", USER_ID in hall._trips and not scene.find_withtag(you_hand.GHOST))
check("its_goal_is_walkable_floor", plan.walkable(*you.feet) and abs(you.feet[0] - spot[0]) < 0.3
      and abs(you.feet[1] - spot[1]) < 0.3, you.feet)
check("it_arrives", until(arrived) and plan.room_at(*hall._feet[USER_ID]) == "Atelier")
saved = data / "ui" / "you_avatar.json"
check("its_spot_is_kept", until(saved.is_file, 4.0) and json.loads(saved.read_text())["room"] == "Atelier",
      saved.read_text() if saved.is_file() else "no file")

# a drop off the floor goes nowhere
feet = you.feet
drag_keeper(6, 6)
check("a_drop_off_the_floor_is_refused", you.feet == feet and arrived())

# click the chest: it walks up, the lid opens on arrival with its cue, then shuts
chest = by_kind[room_objs.CHEST]
item = book._life._items[chest.oid]
closed = scene.itemcget(item, "image")
click_until(middle(chest), lambda: USER_ID in hall._trips)
check("a_click_on_the_chest_walks_to_it", you.feet == chest.spots[0] and USER_ID in hall._trips, you.feet)
check("nothing_plays_on_the_way", played == [] and objs.plays.phase(chest.oid, time.time())[0] == room_objs.WALK, played)
check("the_chest_opens_on_arrival", until(lambda: "obj-chest" in played) and arrived(), played)
pump(0.3)
frames = {scene.itemcget(item, "image")}
for _ in range(6):
    pump(0.12)
    frames.add(scene.itemcget(item, "image"))
check("the_open_chest_is_animated", closed not in frames and len(frames) > 2, len(frames))
check("the_chest_shuts_again", until(lambda: objs.plays.phase(chest.oid, time.time())[0] == room_objs.IDLE, 6.0)
      and until(lambda: scene.itemcget(item, "image") == closed, 2.0))
check("one_cue_per_use", played == ["obj-chest"], played)

# drop it next to the chair: it sits; walking away stands it up
chair = by_kind[room_objs.CHAIR]
x, y = painter.to_canvas(chair.centre[0] + 0.5, chair.centre[1] - 0.4)
drag_keeper(x, y)
check("a_drop_by_the_chair_goes_to_it", you.feet == chair.spots[0], you.feet)
check("it_sits_with_the_chair_cue", until(lambda: "obj-sit" in played) and until(lambda: you._keys["keeper"][2]
                                                                               == you_skin.SIT, 2.0), you._keys)
pump(room_objs.PLAY_S[room_objs.CHAIR] / 3)
check("it_stays_seated", objs.plays.phase(chair.oid, time.time())[0] == room_objs.PLAY)
click_until(painter.to_canvas(*spot), lambda: USER_ID in hall._trips)
check("walking_away_stands_it_up", until(lambda: objs.plays.using(USER_ID) is None, 2.0)
      and until(lambda: you._keys["keeper"][2] != you_skin.SIT, 2.0), (you.feet, you._keys["keeper"]))
until(arrived)

# the bookshelf and the painting
shelf, painting = by_kind[room_objs.SHELF], by_kind[room_objs.PAINTING]
click_until(middle(shelf), lambda: objs.plays.using(USER_ID) == shelf.oid)
check("the_bookshelf_gives_a_book", until(lambda: "obj-book" in played), played)
until(lambda: objs.plays.using(USER_ID) is None, 8.0)
click_until(middle(painting), lambda: objs.plays.using(USER_ID) == painting.oid)
check("the_painting_is_straightened", until(lambda: "obj-frame" in played)
      and objs.straight.get(painting.oid, 0.0) > time.time(), played)
until(lambda: objs.plays.using(USER_ID) is None, 6.0)

# the avatar's menu changes its skin; the pick is kept
menu = tk.Menu(app.root, tearoff=0)
skins = you_hand.skin_menu(app, menu)
labels = [skins.entrycget(i, "label") for i in range(skins.index("end") + 1)]
check("the_menu_lists_the_keeper_and_the_skins", labels[0] == "Keeper (original)" and "Forest Scout" in labels, labels)
before = scene.itemcget(you._items["keeper"], "image")
skins.invoke(labels.index("Forest Scout"))
pump(0.5)
check("the_avatar_wears_the_skin", you.skin == "forest_scout" and you._keys["keeper"][1] == "forest_scout"
      and scene.itemcget(you._items["keeper"], "image") != before, you._keys)
check("the_skin_is_kept", you_skin.load(data) == "forest_scout")
book._you = None
pump(0.5)
you = you_view.view_for(book)
check("a_new_start_wears_it_again", you.skin == "forest_scout", you.skin)
skins.invoke(0)
pump(0.3)
check("back_to_the_keeper", you.skin == you_skin.KEEPER and you_skin.load(data) == you_skin.KEEPER)

# the map editor on: its drag wins, the avatar and the objects stay as they are
until(arrived)
map_editor_view.toggle(app, True)
pump(0.3)
feet, count = you.feet, len(played)
seen = drag_keeper(*painter.to_canvas(floor.u0 + 4.5, floor.v0 + 6.5))
check("editor_on_no_avatar_drag", seen == 0 and you.feet == feet and arrived(), (seen, you.feet))
click(*middle(chest))
pump(0.5)
check("editor_on_objects_do_not_answer", objs.plays.using(USER_ID) is None and len(played) == count, played)
map_editor_view.toggle(app, False)
pump(0.2)
click_until(middle(chest), lambda: objs.plays.using(USER_ID) == chest.oid)
check("editor_off_they_answer_again", objs.plays.using(USER_ID) == chest.oid and you.feet == chest.spots[0])
print("done", flush=True)
os._exit(0)
