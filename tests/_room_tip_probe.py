"""Child process for ``test_room_tip``: no floating boxes on the Dungeon floor; hover shows one room tip. Exit 77 without Tk.

    python tests/_room_tip_probe.py <repo root> <data dir>

Made-up rooms, sessions and a decision in the given data dir. Prints ``ok <check>``; a failed check exits 1.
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

from cli_avatars.app import cues, inside_roster, room_tip  # noqa: E402
from cli_avatars.app import session_rooms as sr  # noqa: E402
from cli_avatars.app.dungeon_rooms import RoomsPainter  # noqa: E402
from cli_avatars.app.places import PlaceBook  # noqa: E402
from cli_avatars.app.render import PhotoCache  # noqa: E402
from cli_avatars.model.agent import AgentInfo  # noqa: E402
from cli_avatars.model.place import INSIDE, Place  # noqa: E402
from cli_avatars.world.avatar import Avatar  # noqa: E402
from decisions import ask_decision  # noqa: E402
from topics import set_topic  # noqa: E402


def check(name: str, ok: bool, detail: str = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


data = Path(sys.argv[2])
clock = [1_795_000_000.0]
played = []
cues._player = lambda name, app: played.append(name)
model = sr.SessionRooms(data / "ui" / "session_rooms.json")
model.open(sr.MAIN, "claude", "moon-forge")
model.open(sr.SIMPLE, "claude", "glass-orchard")
for topic in ("moon-forge", "glass-orchard"):
    set_topic(data, topic, title=topic, project="lantern", status="open")
agents = {"a1b2c3d4": AgentInfo("a1b2c3d4", "Quill", status="busy", source="claude", project="moon-forge",
                                subagents=2, last_seen=clock[0]),
          "e5f6a7b8": AgentInfo("e5f6a7b8", "Owl", status="idle", source="claude", project="glass-orchard",
                                last_seen=clock[0])}
root.geometry("900x700+0+0")
canvas = tk.Canvas(root, width=900, height=700, bg="#06040b", highlightthickness=0, bd=0)
canvas.pack()
canvas._rooms_painter = RoomsPainter(source=lambda: model.layout(clock[0]))
app = SimpleNamespace(
    root=root, config={}, desktop_escape=False, _drag_av=None, render=SimpleNamespace(photos=PhotoCache()),
    places=None, _inside={aid: Avatar(a, 800, 600, 0, None, spring_mode=True) for aid, a in agents.items()},
    _chat_directory=lambda: data, scanner=SimpleNamespace(get_agents=lambda: agents),
    dungeon=SimpleNamespace(scene=canvas, _zoom=1, _pan=(0, 0), _offscreen=True), _session_rooms=model)
book = PlaceBook(app, path=None)
app.places = book
for aid in agents:
    book._actors[aid] = Place(aid, INSIDE, "new", None)
hall = inside_roster.hall(book)
hall._talk = lambda: []
hall._rooms = lambda: ([], [])
root.update()
canvas._rooms_painter.paint(canvas)


def tick(n: int = 4) -> None:
    for _ in range(n):
        clock[0] += 0.05
        book._now = clock[0]
        book.draw_inside()
    root.update()


def tips() -> tuple:
    return canvas.find_withtag(room_tip.TAG)


tick(8)
floating = [t for t in ("door-sign", "door-plaque", "repo-badge") if canvas.find_withtag(t)]
check("no floating boxes", not floating, str(floating))
check("titles stay", len(canvas.find_withtag("room-title")) >= 3)
check("no tip at rest", not tips())
floor = hall.plan().floor("glass-orchard")
x, y = canvas._rooms_painter.to_canvas(floor.u0 + floor.w / 2.0, floor.v0 + floor.h / 2.0)
canvas.event_generate("<Motion>", x=round(x), y=round(y))
tick()
tip = room_tip.tip_for(book)
check("hover room shows", len(tips()) == 1 and tip.room == "glass-orchard", f"{tips()} {tip.room}")
check("tip says the sign and counts", any("glass-orchard" in t for t in tip.lines)
      and any("CLAUDE" in t.upper() for t in tip.lines) and any("agent" in t for t in tip.lines), str(tip.lines))
check("tip on top", canvas.find_all()[-1] == tips()[0])
item, image = tips()[0], canvas.itemcget(tips()[0], "image")
tick(10)
check("steady", tips() == (item,) and canvas.itemcget(item, "image") == image)
ask_decision(data, agent="claude:e5f6a7b8", room="glass-orchard", question="Oak or ash?", options=["a=oak", "b=ash"])
clock[0] += 3.0
tick()
check("in place", tips() == (item,) and canvas.itemcget(item, "image") != image
      and any("decision waits" in t for t in tip.lines), str(tip.lines))
av = app._inside["a1b2c3d4"]
canvas.event_generate("<Motion>", x=round(av.x + av.aw / 2.0), y=round(av.y + av.ah / 2.0))
tick()
check("hover avatar shows its room", tip.room == hall.room_of("a1b2c3d4") and len(tips()) == 1,
      f"{tip.room} {hall.room_of('a1b2c3d4')}")
canvas.event_generate("<Motion>", x=2, y=2)
tick()
check("off the rooms hides", not tips() and tip.room is None)
check("no new toplevel", not [w for w in root.winfo_children() if isinstance(w, tk.Toplevel)])
check("no sound", played == [], str(played))
