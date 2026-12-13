"""Child process for ``test_forge``: the Forja on the vault map's floor. Exit 77 without Tk.

    python tests/_forge_probe.py <repo root> <data dir>

Prints ``ok <check>``; a failed check exits 1.
"""

import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, sys.argv[1])
try:
    import tkinter as tk

    root = tk.Tk()
except Exception:
    raise SystemExit(77)

from cli_avatars.app import cues, forge, forge_art, forge_view, inside_roster, map_doors, room_tip  # noqa: E402
from cli_avatars.app import start_card, vault_atelier  # noqa: E402
from cli_avatars.app.dungeon_rooms import RoomsPainter  # noqa: E402
from cli_avatars.app.places import PlaceBook  # noqa: E402
from cli_avatars.app.render import PhotoCache  # noqa: E402


def check(name: str, ok: bool, detail: str = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


data = Path(sys.argv[2])
clock = [1_795_000_000.0]
played, opened = [], []
cues._player = lambda name, app: played.append(name)
start_card.reopen = opened.append
layout = vault_atelier.layout()
root.geometry("1100x800+0+0")
canvas = tk.Canvas(root, width=1100, height=800, bg="#06040b", highlightthickness=0, bd=0)
canvas.pack()
canvas._rooms_painter = RoomsPainter(source=lambda: layout)
view = SimpleNamespace(scene=canvas, _zoom=1, _pan=(0, 0), _offscreen=True, _center="dungeon")
app = SimpleNamespace(
    root=root, config={}, desktop_escape=False, _drag_av=None, render=SimpleNamespace(photos=PhotoCache()),
    places=None, _inside={}, _chat_directory=lambda: data, scanner=SimpleNamespace(get_agents=lambda: {}),
    dungeon=view, _session_rooms=vault_atelier.AtelierRooms(None))
book = PlaceBook(app, path=None)
app.places = book
hall = inside_roster.hall(book)
hall._talk = lambda: []
hall._rooms = lambda: ([], [])
root.update()
canvas._rooms_painter.paint(canvas)


def tick(seconds: float = 0.0) -> None:
    clock[0] += seconds
    book._now = clock[0]
    book.draw_inside()
    root.update()


def spot(name: str) -> tuple[int, int]:
    box = dict(map_doors.boxes(layout))[name]
    x0, y0, s = canvas._rooms_painter._corner()
    return round(x0 + (box[0] + box[2]) / 2.0 * s), round(y0 + (box[1] + box[3]) / 2.0 * s)


tick()
items = canvas.find_withtag(forge_view.TAG)
check("forja on the floor", forge.room(canvas._rooms_painter.layout) is not None and len(items) == 1, str(items))
check("titled", "Forja" in room_tip.sys.modules["cli_avatars.app.room_title"]._titles(book)._items)
clock[0] = int(clock[0]) + 0.01
tick()
image, at = canvas.itemcget(items[0], "image"), canvas.coords(items[0])
tick(0.04)
check("steady inside a step", canvas.itemcget(items[0], "image") == image and canvas.coords(items[0]) == at)
tick(0.2)
check("animated", canvas.itemcget(items[0], "image") != image and canvas.find_withtag(forge_view.TAG) == items)
map_doors.hover(view, *spot("forge"))
check("hand on the forge", canvas.cget("cursor") == "hand2")
check("forge opens the start card", map_doors.open_at(app, *spot("forge")) and opened == [app], str(opened))
check("quiet with the pointer away", played == [], str(played))
check("bellows puff", map_doors.open_at(app, *spot("forge:bellows")) and played == ["bellows"]
      and forge_view.key(clock[0], forge_view.state(app), 1)[2] == 0, str(played))
del played[:]
canvas.event_generate("<Motion>", x=spot("forge")[0], y=spot("forge")[1])
for _ in range(2 * forge_art.STEPS):
    tick(1.0 / forge_view.FX_HZ)
tip = room_tip.tip_for(book)
check("hover sounds the hammer", played[:4] == ["hammer", "hammer-b", "hammer", "hammer-b"]
      or played[:4] == ["hammer-b", "hammer", "hammer-b", "hammer"], str(played))
check("tip says what it does", tip.room == "Forja" and any("setup" in line for line in tip.lines), str(tip.lines))
canvas.event_generate("<Motion>", x=4, y=4)
tick(0.5)
key = book._life._keys["forge"]
check("eight dwarves at work", key[4] == 0 and len(forge_view.crew_now(key)) == 8, str(key))
del played[:]
app._bootcheck_report = SimpleNamespace(checks=[SimpleNamespace(status="ok"), SimpleNamespace(status="fail")])
calm = canvas.itemcget(items[0], "image")
for _ in range(48):
    tick(1.0 / forge_view.FX_HZ)
key = book._life._keys["forge"]
check("a failed check starts the chaos", key[4] == forge_art.HOT and canvas.itemcget(items[0], "image") != calm
      and canvas.find_withtag(forge_view.TAG) == items, str(key))
check("the alarm sounds once", played == ["alarm"], str(played))
canvas.event_generate("<Motion>", x=spot("forge")[0], y=spot("forge")[1])
tick(0.2)
tip = room_tip.tip_for(book)
check("the tip says something failed", tip.room == "Forja" and any("failed" in line for line in tip.lines),
      str(tip.lines))
app._bootcheck_report = SimpleNamespace(checks=[SimpleNamespace(status="ok")])
for _ in range(64):
    tick(1.0 / forge_view.FX_HZ)
check("calm returns", book._life._keys["forge"][4] == 0, str(book._life._keys["forge"]))
check("the bell starts a drill", map_doors.open_at(app, *spot("forge:bell")) and forge_view.failing(app, clock[0]))
