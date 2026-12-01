"""Child process for ``test_summon_idle``: the Summon plate on an off-screen Throne tab, its canvas writes counted.

    python tests/_summon_idle_probe.py <repo root> <empty work dir>

Prints ``ok <check>`` per check; any failed check exits 1. Exit 77 without a display. Made-up data only.
"""

import os
import sys
import time
from pathlib import Path
from types import SimpleNamespace

DATA = Path(sys.argv[2])
os.environ["CLI_AVATARS_DATA_DIR"] = str(DATA)
sys.path.insert(0, sys.argv[1])
try:
    import tkinter as tk

    root = tk.Tk()
except Exception:
    raise SystemExit(77)

from cli_avatars.app import session_rooms as sr  # noqa: E402
from cli_avatars.app import summon_ui  # noqa: E402
from cli_avatars.app.dungeon_window import DungeonWindow  # noqa: E402


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def noop(*_args, **_kwargs) -> None:
    return None


def pump(seconds: float, until=None) -> None:
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        root.update()
        if until is not None and until():
            return
        time.sleep(0.02)


warden = SimpleNamespace(name="Warden", project="keep", status="idle", skin="", parent_id="")
app = SimpleNamespace(
    root=root, config={}, desktop_escape=False, _quit=noop, _toggle_rooms=noop, _toggle_chat=noop,
    _create_hud_win=noop, _chat_window=None, _chat_directory=lambda: str(DATA),
    scanner=SimpleNamespace(get_agents=lambda: {"w1": warden}), _show_chat=noop,
    _session_rooms=sr.SessionRooms(None),
)
view = DungeonWindow(app)
app.dungeon = view
view.build(offscreen=True)
root.deiconify()
root.geometry("1366x768+0+0")
root.update()
view.show_center("throne")
panel = view.throne
canvas = panel.canvas
pump(20, lambda: bool(panel._frames))
check("room drawn", bool(panel._frames) and panel._item is not None, panel._frames)

writes: list = []


def counted(name):
    real = getattr(canvas, name)

    def call(*args, **kwargs):
        caller = sys._getframe(1).f_code.co_filename
        reads = (name == "coords" and len(args) <= 1) or (name == "itemconfigure" and not kwargs and len(args) <= 1)
        if Path(caller).name == "summon_ui.py" and not reads:
            writes.append((name, args[0] if args else None))
        return real(*args, **kwargs)

    return call


for name in ("coords", "itemconfigure", "tag_raise", "tag_lower", "lift", "lower", "move", "moveto"):
    setattr(canvas, name, counted(name))


def plate():
    item = canvas.find_withtag(summon_ui.TAG)[0]
    return [round(v) for v in canvas.coords(item)], canvas.itemcget(item, "state")


def on_top() -> bool:
    return not canvas.find_above(summon_ui.TAG)


def ticks(n: int = 20) -> list:
    writes.clear()
    for _ in range(n):
        summon_ui.sync_throne(panel)
    return list(writes)


ticks(1)
width, height = canvas.winfo_width(), canvas.winfo_height()
check("plate shown at the foot of the hall", plate() == ([width // 2, height - 36], "normal") and on_top(), plate())
found = ticks()
check("idle ticks write nothing", not found, f"{len(found)} writes over 20 ticks: {found[:6]}")
writes.clear()
pump(2.5)
check("the live tab writes nothing while idle", not writes, f"{len(writes)}: {writes[:6]}")

root.geometry("1100x700+0+0")
pump(1, lambda: canvas.winfo_width() != width)
width, height = canvas.winfo_width(), canvas.winfo_height()
found = ticks()
# A resize redraws the room's overlays above the plate, so one raise may follow the move.
check("a resize moves the plate once", [w[0] for w in found] in (["coords"], ["coords", "tag_raise"])
      and plate() == ([width // 2, height - 36], "normal") and on_top(), (found, plate()))

canvas.create_rectangle(0, 0, 4, 4, tags=("newer",))
found = ticks()
check("an item drawn over the plate raises it once", [w[0] for w in found] == ["tag_raise"] and on_top(), found)
canvas.delete("newer")

canvas.create_text(0, 0, text="No folder chosen", tags=(summon_ui.NOTE,))
found = ticks()
note = canvas.find_withtag(summon_ui.NOTE)[0]
check("a new note is placed under the plate once", len(found) <= 3 and on_top() and [round(v) for v in canvas.coords(note)]
      == [width // 2, height - 12], (found, canvas.coords(note)))
canvas.delete(summon_ui.NOTE)

app._session_rooms.open(sr.MAIN, "claude", "high-keep")
found = ticks()
check("an open main hides the plate once", [w[0] for w in found] == ["itemconfigure"]
      and plate()[1] == "hidden", (found, plate()))
app._session_rooms.end("high-keep", until=1)
found = ticks()
check("an ended main shows it again once", [w[0] for w in found] == ["itemconfigure"]
      and plate() == ([width // 2, height - 36], "normal"), (found, plate()))

view.show_center("tasks")
root.update()
writes.clear()
pump(1.5)
check("a hidden tab writes nothing", not writes, writes[:6])
view.show_center("throne")
pump(1.5)
check("back on the tab the plate stays at the foot", plate() == ([width // 2, height - 36], "normal"), plate())
root.destroy()
