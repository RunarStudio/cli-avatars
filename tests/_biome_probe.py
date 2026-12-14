"""Child process for ``test_biome``: a cementerio project room on the vault map's floor. Exit 77 without Tk.

    python tests/_biome_probe.py <repo root> <data dir>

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

from cli_avatars.app import biome, biome_view, cues, grave_art, inside_roster, map_tree, vault_atelier  # noqa: E402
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
played = []
cues._player = lambda name, app: played.append(name)
TASKS = [map_tree.Task("Paint the lantern", "paint-the-lantern", "faro", "", 500),
         map_tree.Task("Rake the beds", "rake-the-beds", "huerto", "", 200)]
layouts = [vault_atelier.layout(TASKS, None, ["faro", "huerto"], None, {"faro": "cementerio"})]
root.geometry("1100x800+0+0")
canvas = tk.Canvas(root, width=1100, height=800, bg="#06040b", highlightthickness=0, bd=0)
canvas.pack()
canvas._rooms_painter = RoomsPainter(source=lambda: layouts[0])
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


def middle(name: str) -> tuple[int, int]:
    room = next(r for r in layouts[0]["rooms"] if r["name"] == name)
    x, y = canvas._rooms_painter.to_canvas(room["origin"][0] + room["size"][0] / 2, room["origin"][1] + room["size"][1] / 2)
    return round(x), round(y)


tick()
items = canvas.find_withtag(biome_view.TAG)
check("graveyard on the floor", len(biome.rooms(canvas._rooms_painter.layout)) == 1 and len(items) == 1, str(items))
clock[0] = int(clock[0]) + 0.01
tick()
image, at = canvas.itemcget(items[0], "image"), canvas.coords(items[0])
tick(0.04)
check("steady inside a step", canvas.itemcget(items[0], "image") == image and canvas.coords(items[0]) == at)
tick(0.3)
check("animated", canvas.itemcget(items[0], "image") != image and canvas.find_withtag(biome_view.TAG) == items)
for _ in range(grave_art.LOOP):
    tick(1.0 / biome_view.FX_HZ)
check("quiet with the pointer away", played == [], str(played))
canvas.event_generate("<Motion>", x=middle("huerto")[0], y=middle("huerto")[1])
for _ in range(grave_art.LOOP):
    tick(1.0 / biome_view.FX_HZ)
check("quiet over another room", played == [], str(played))
canvas.event_generate("<Motion>", x=middle("faro")[0], y=middle("faro")[1])
for _ in range(3 * grave_art.LOOP):
    tick(1.0 / biome_view.FX_HZ)
check("hover sounds the wind", played.count("grave-wind") == 3 and played.count("grave-owl") == 1
      and set(played) == {"grave-wind", "grave-owl"}, str(played))
layouts[0] = vault_atelier.layout(TASKS, None, ["faro", "huerto"])
canvas._rooms_painter.sync()
canvas._rooms_painter.paint(canvas)
tick(0.3)
check("no layer without a biome", canvas.find_withtag(biome_view.TAG) == (), str(canvas.find_withtag(biome_view.TAG)))
