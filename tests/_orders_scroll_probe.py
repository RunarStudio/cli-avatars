"""Child process for ``test_orders_scroll``: the Orders scroll on an off-screen Throne tab. Exit 77 without a display.

    python tests/_orders_scroll_probe.py <repo root> <empty work dir>

Prints ``ok <check>`` per check; any failed check exits 1. Made-up cards and bots only.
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

from cli_avatars.app import throne_orders as to  # noqa: E402
from cli_avatars.app.dungeon_window import DungeonWindow  # noqa: E402
from registry.facade import Registry  # noqa: E402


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


reg = Registry(DATA)
ids = {}
for title, column, bot in (("Forge the east gate runes", "doing", "ember@forge"), ("Map the lower crypt", "todo", "moss"),
                           ("Light the beacons", "done", "ember")):
    found = reg.task_create("keep", title, assignee=bot)
    if column != "todo":
        reg.task_move(found["id"], column)
    ids[title] = found["id"]

warden = SimpleNamespace(name="Warden", project="keep", status="busy", skin="", parent_id="")
app = SimpleNamespace(
    root=root, config={}, desktop_escape=False, _quit=noop, _toggle_rooms=noop, _toggle_chat=noop,
    _create_hud_win=noop, _chat_window=None, _chat_directory=lambda: str(DATA),
    scanner=SimpleNamespace(get_agents=lambda: {"w1": warden}), _show_chat=noop,
)
view = DungeonWindow(app)
app.dungeon = view
view.build(offscreen=True)
root.deiconify()
root.geometry("1366x768+0+0")
root.update()
view.show_center("throne")
panel = view.throne
pump(20, lambda: bool(panel._frames))
check("room drawn", bool(panel._frames) and panel._item is not None, panel._frames)


def shown_orders():
    return next((k for k in panel._key or () if isinstance(k, to.Orders)), None)


rows = shown_orders()
check("scroll rows", rows is not None and [(r.title, r.who) for r in rows.rows]
      == [("FORGE THE", "EMBER"), ("MAP THE", "MOSS")], rows)

writes = {"image": 0, "other": 0}
canvas = panel.canvas


def counted(name):
    real = getattr(canvas, name)

    def call(*args, **kwargs):
        target = args[0] if args else None
        writes["image" if target == panel._item or name == "create_image" else "other"] += 1
        return real(*args, **kwargs)

    return call


for name in ("create_image", "itemconfigure", "coords", "delete"):
    setattr(canvas, name, counted(name))
draws = []
real_draw = panel._draw
panel._draw = lambda: (draws.append(1), real_draw())
pump(3.5)
check("idle writes nothing", writes["image"] == 0 and not draws, (writes, draws))
print(f"idle summon plate writes {writes['other']}")

before = panel._frames
reg.task_assign(ids["Map the lower crypt"], "quill")
pump(10, lambda: panel._frames is not before)
rows = shown_orders()
check("assignee change redraws once", panel._frames is not before and len(draws) == 1
      and rows is not None and rows.rows[1].who == "QUILL", (writes, draws, rows))


def click(point) -> None:
    x, y = point
    s, (ox, oy) = panel._scale, panel._origin
    canvas.event_generate("<Button-1>", x=round(ox + x * s), y=round(oy + y * s))
    root.update()


x0, y0, x1, y1 = to.box()
click((x0 - 30, y1 + 30))
check("click elsewhere stays", view._center == "throne", view._center)
s, (ox, oy) = panel._scale, panel._origin
canvas.event_generate("<Motion>", x=round(ox + (x0 + x1) / 2 * s), y=round(oy + (y0 + y1) / 2 * s))
root.update()
check("hand cursor", str(canvas.cget("cursor")) == "hand2", canvas.cget("cursor"))
click(((x0 + x1) / 2, (y0 + y1) / 2))
check("click opens the board", view._kanban.state() == "normal", view._center)
root.destroy()
