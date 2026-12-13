"""Child process for ``test_left_column``: the main window with no left column, and the map's room click and warn mark.

    python tests/_left_column_probe.py <repo root> <data dir>

Exit 77 without Tk. Prints ``ok <check>``; a failed check exits 1.
"""

import os
import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, sys.argv[1])
os.environ["CLI_AVATARS_DATA_DIR"] = sys.argv[2]
try:
    import tkinter as tk

    root = tk.Tk()
except Exception:
    raise SystemExit(77)

from cli_avatars.app import inside_roster, map_doors, room_warn, vault_atelier  # noqa: E402
from cli_avatars.app.dungeon_rooms import RoomsPainter  # noqa: E402
from cli_avatars.app.dungeon_window import DungeonWindow  # noqa: E402
from cli_avatars.app.places import PlaceBook  # noqa: E402
from cli_avatars.app.render import PhotoCache  # noqa: E402

data = Path(sys.argv[2])


def check(name: str, ok: bool, detail: str = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def noop(*_args, **_kwargs) -> None:
    return None


def tree(widget):
    for child in widget.winfo_children():
        yield child
        yield from tree(child)


def words(widget) -> list[str]:
    out = []
    for w in tree(widget):
        try:
            out.append(str(w.cget("text")).strip())
        except tk.TclError:
            pass
    return out


app = SimpleNamespace(root=root, config={}, desktop_escape=False, _quit=noop, _toggle_chat=noop, _create_hud_win=noop,
                      _chat_directory=lambda: data)
view = app.dungeon = DungeonWindow(app)
view.build(offscreen=True)
root.deiconify()
root.geometry("1200x700")
root.update()
check("no left column", not hasattr(view, "_left") and view._mid.winfo_x() < 12, str(view._mid.winfo_x()))
check("no topics toggle", "Topics" not in words(root) and not hasattr(app, "_rooms_btn"))
view.show_center("sessions")
root.update()
shown = words(view._sessions)
check("sessions view", view._center == "sessions" and "Open session" in shown and "Usage" in shown, str(shown))
view.show_center("memmap")
root.update()
panel = getattr(app, "_memmap_panel", None)
check("memory map view", view._center == "memmap" and panel is not None and panel.frame.winfo_ismapped())
view.show_center("dungeon")

layout = vault_atelier.layout()
top = tk.Toplevel(root)
top.geometry("1100x800+0+0")
canvas = tk.Canvas(top, width=1100, height=800, bg="#06040b", highlightthickness=0, bd=0)
canvas.pack()
canvas._rooms_painter = RoomsPainter(source=lambda: layout)
agents = {}
picked = []
floor = SimpleNamespace(scene=canvas, _zoom=1, _pan=(0, 0), _offscreen=True, _center="dungeon")
mapped = SimpleNamespace(
    root=root, config={}, desktop_escape=False, _drag_av=None, render=SimpleNamespace(photos=PhotoCache()),
    places=None, _inside={}, _chat_directory=lambda: data, scanner=SimpleNamespace(get_agents=lambda: agents),
    dungeon=floor, _session_rooms=vault_atelier.AtelierRooms(None), _select_topic=picked.append)
book = PlaceBook(mapped, path=None)
mapped.places = book
hall = inside_roster.hall(book)
hall._talk = lambda: []
hall._rooms = lambda: ([], [])
top.update()
canvas._rooms_painter.paint(canvas)
clock = [1_795_000_000.0]


def tick(seconds: float = 0.0) -> None:
    clock[0] += seconds
    book._now = clock[0]
    book.draw_inside()
    root.update()


def middle(name: str) -> tuple[int, int]:
    found = hall.plan().floor(name)
    x, y = canvas._rooms_painter.to_canvas(found.u0 + found.w / 2.0, found.v0 + found.h / 2.0)
    return round(x), round(y)


tick()
check("room click opens chat", map_doors.room_chat(mapped, *middle("Atelier")) and picked == ["atelier"], str(picked))
box = canvas.bbox(book._room_titles._items["Atelier"])
title = ((box[0] + box[2]) // 2, (box[1] + box[3]) // 2)
floor.app = mapped
map_doors.hover(floor, *title)
check("hand on a title", canvas.cget("cursor") == "hand2")
check("title click opens chat", map_doors.room_chat(mapped, *title) and picked == ["atelier", "atelier"], str(picked))
del picked[1:]
corridor = next(r["name"] for r in layout["rooms"] if r.get("corridor"))
check("corridor click opens nothing", not map_doors.room_chat(mapped, *middle(corridor)) and picked == ["atelier"])
agents["claude:orch"] = SimpleNamespace(agent_id="claude:orch", name="Orch", status="error", source="claude",
                                        project=str(data / "atelier"), last_seen=clock[0], failed=True,
                                        is_demo=False, subagents=0)
tick(room_warn.READ_S + 0.1)
marks = canvas.find_withtag(room_warn.TAG)
title = book._room_titles._items.get("Atelier")
near = bool(marks) and title is not None and abs(canvas.bbox(marks[0])[2] - canvas.bbox(title)[0]) < 40 \
    and 0 < canvas.coords(marks[0])[1] - canvas.bbox(title)[1] < (canvas.bbox(title)[3] - canvas.bbox(title)[1]) // 3
check("warn mark on its room", len(marks) == 1 and near, f"{marks} {title}")
agents["claude:orch"].failed, agents["claude:orch"].status = False, "idle"
tick(room_warn.READ_S + 0.1)
check("mark goes when fixed", not canvas.find_withtag(room_warn.TAG))
print("ok done")
