"""Child process for ``test_map_editor``: the Dungeon on a fixture vault, a room dragged with the map editor off
(the floor pans, nothing written), then on from the ⋯ menu (the room moves, its corridor follows), the on-map
toggle, Esc. Exit 77 without Tk.

    python tests/_map_editor_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1. HOME and the data folder are temporary (set by the test).
"""

import json
import os
import socket
import sys
import time
from pathlib import Path

sys.path.insert(0, sys.argv[1])
sys.path.insert(0, str(Path(sys.argv[1]) / "tests"))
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
from cli_avatars.app import first_run, map_edit, map_editor_view, map_file, shell  # noqa: E402
from cli_avatars.app import main as app_main  # noqa: E402
from test_map_edit import _free  # noqa: E402

work = Path(sys.argv[2])
work.mkdir(parents=True)
data = Path(os.environ["CLI_AVATARS_DATA_DIR"])
data.mkdir(parents=True, exist_ok=True)
Path(os.environ["HOME"]).mkdir(parents=True, exist_ok=True)
vault = work / "vault"
make_vault.make(vault, "small", 7)
config = work / "config.json"
config.write_text(json.dumps({"vault": {"root": str(vault)}, "desktop": {"bootcheck": False}, "ui": {"mvp": False}}),
                  encoding="utf-8")
shell.CONFIG_PATH = config


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def pump(n: int = 10) -> None:
    for _ in range(n):
        app.root.update()
        time.sleep(0.02)


def rooms() -> dict:
    return {r["id"]: r for r in map_edit.read(vault)["rooms"]}


def drag(rid: str, to) -> None:
    """Press on ``rid``'s middle, move in steps until its corner sits on ``to``, release."""
    room = rooms()[rid]
    (u, v), (w, h) = room["position"], room["tiles"]
    cu, cv = u + w / 2.0, v + h / 2.0
    painter = scene._rooms_painter
    x0, y0 = painter.to_canvas(cu, cv)
    x1, y1 = painter.to_canvas(cu + to[0] - u, cv + to[1] - v)
    scene.event_generate("<ButtonPress-1>", x=int(x0), y=int(y0))
    for i in range(1, 9):
        scene.event_generate("<B1-Motion>", x=int(x0 + (x1 - x0) * i / 8), y=int(y0 + (y1 - y0) * i / 8))
        pump(1)
    ghosts.append(len(scene.find_withtag(map_editor_view.GHOST)))
    scene.event_generate("<ButtonRelease-1>", x=int(x1), y=int(y1))
    pump(4)


ghosts = []
first_run.vault_start(data, config)
app = shell.OverlayApp()
app_main._open_atelier(app, data)
pump(30)
view = app.dungeon
scene = view.scene
view.show_center("dungeon")
pump(10)
path = vault / map_file.PATH
before = rooms()
rid = "task:paint-the-pebble-12"
check("fixture_room", rid in before, sorted(before))
spot = _free(vault, rid)

camera = scene._camera.saved()
drag(rid, spot)
check("editor_off_writes_nothing", not path.exists())
check("editor_off_drag_pans_the_floor", scene._camera.saved() != camera, camera)
check("editor_off_room_stays", rooms()[rid]["position"] == before[rid]["position"])
check("editor_off_no_ghost", ghosts[-1] == 0, ghosts)

labels = [view._more_menu.entrycget(i, "label") for i in range(view._more_menu.index("end") + 1)
          if view._more_menu.type(i) != "separator"]
check("more_menu_has_map_editor", "Map editor" in labels, labels)
view._more_menu.invoke(labels.index("Map editor") + 1)
pump(5)
check("menu_turns_it_on", map_editor_view.on(app) and view._edit_var.get())
check("undo_and_reset_buttons_shown", {"edit", "undo", "reset"} <= set(app._map_edit_rects), app._map_edit_rects)

drag(rid, spot)
check("ghost_shown_while_dragging", ghosts[-1] == 1, ghosts)
check("drop_writes_the_override", path.exists() and json.loads(path.read_text())["rooms"][rid]["at"] == spot,
      path.read_text() if path.exists() else "no file")
pump(150)
drawn = [r for r in scene._rooms_painter.layout["rooms"] if r.get("session") == rid and not r.get("corridor")]
check("map_laid_again_with_the_room_moved", drawn and list(drawn[0]["origin"]) == spot, drawn[:1])
halls = [r for r in scene._rooms_painter.layout["rooms"] if r.get("corridor") and r.get("link") == rid]
check("its_corridor_follows", halls and halls[0]["origin"] != before[rid]["hall"][0][:2], halls[:1])
check("ghost_gone_after_the_drop", not scene.find_withtag(map_editor_view.GHOST))

saved = path.read_bytes()
drag(rid, rooms()["project:ladder"]["position"])
check("refused_drop_leaves_the_file", path.read_bytes() == saved)
check("refusal_says_why", "overlaps" in app._map_edit_note[0], app._map_edit_note)

x, y = (int(n) for n in scene._rooms_painter.to_canvas(*[p + 2 for p in rooms()[rid]["position"]]))
scene.event_generate("<ButtonPress-1>", x=x, y=y)
scene.event_generate("<ButtonRelease-1>", x=x, y=y)
scene.event_generate("<ButtonPress-1>", x=x, y=y)  # Tk takes it as a double press
check("a_double_press_on_a_room_grabs_it", app._map_press == "room", getattr(app, "_map_press", None))
scene.event_generate("<ButtonRelease-1>", x=0, y=0)
pump(2)
check("double_press_without_a_move_writes_nothing", path.read_bytes() == saved)

x0, y0 = app._map_edit_rects["undo"][:2]
scene.event_generate("<ButtonPress-1>", x=x0 + 2, y=y0 + 2)
scene.event_generate("<ButtonRelease-1>", x=x0 + 2, y=y0 + 2)
pump(3)
check("undo_button_brings_the_room_back", json.loads(path.read_text())["rooms"] == {}, path.read_text())

scene.focus_force()
pump(2)
scene.event_generate("<KeyPress>", keysym="Escape")
pump(3)
check("escape_leaves_the_editor", not map_editor_view.on(app) and not view._edit_var.get())
check("buttons_folded_to_the_toggle", set(app._map_edit_rects) == {"edit"}, app._map_edit_rects)

x0, y0 = app._map_edit_rects["edit"][:2]
scene.event_generate("<ButtonPress-1>", x=x0 + 2, y=y0 + 2)
scene.event_generate("<ButtonRelease-1>", x=x0 + 2, y=y0 + 2)
pump(3)
check("on_map_toggle_turns_it_on", map_editor_view.on(app))
print("done", flush=True)
os._exit(0)
