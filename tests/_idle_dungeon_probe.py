"""Child process for ``test_idle_dungeon``: the open app on a fixture vault. A made-up Claude session works, stops
(the map goes dark, the Atelier and the Forja stay lit, the tick slows), a made-up bot works in a room (it lights),
the session works again (all lit, full rate). Exit 77 without Tk.

    python tests/_idle_dungeon_probe.py <repo root> <work root>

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
from cli_avatars.app import first_run, night, rest, shell  # noqa: E402
from cli_avatars.app import main as app_main  # noqa: E402
from cli_avatars.app.inside_roster import hall as hall_of  # noqa: E402
from cli_avatars.model.agent import AgentInfo  # noqa: E402

work = Path(sys.argv[2])
work.mkdir(parents=True)
data = Path(os.environ["CLI_AVATARS_DATA_DIR"])
data.mkdir(parents=True, exist_ok=True)
Path(os.environ["HOME"]).mkdir(parents=True, exist_ok=True)
vault = work / "vault"
make_vault.make(vault, "small", 7)
config = work / "config.json"
config.write_text(json.dumps({"vault": {"root": str(vault)}, "ui": {"mvp": False}, "desktop": {"bootcheck": False}}),
                  encoding="utf-8")
shell.CONFIG_PATH = config


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def pump(seconds: float) -> None:
    end = time.time() + seconds
    while time.time() < end:
        app.root.update()
        time.sleep(0.01)


first_run.vault_start(data, config)
app = shell.OverlayApp()
app.root.geometry("1500x900+0+0")
app_main._open_atelier(app, data)
app.root.update()
extra: dict = {}
scan = app.scanner.get_agents
app.scanner.get_agents = lambda: {**scan(), **extra}
claude = AgentInfo(agent_id="a1b2c3d4", name="Claude-a1b2", status="busy", tool="Edit", source="claude")
extra[claude.agent_id] = claude
pump(4.0)
scene = app.dungeon.scene
check("a working session: no night", not scene.find_withtag(night.TAG), scene.find_withtag(night.TAG))
check("a working session: full rate", app._rest.next_ms == rest.full_ms(), app._rest.next_ms)

extra.clear()
pump(rest.FADE_S["dusk"] + 0.8)
items = night.night_for(scene)._items
dark = {key[1] for key in items if key[0] == "room"}
check("at rest the night is up", scene.find_withtag(night.TAG) and dark)
check("the Atelier and the Forja stay lit", not dark & {"Atelier", "Forja"}, sorted(dark))
check("the main rooms glow", {("halo", "Atelier"), ("halo", "Forja")} <= set(items), sorted(items))
check("the dark is gray75", {scene.itemcget(items[("room", n)], "stipple") for n in dark} == {"gray75"})
order = scene.find_all()
low = min(order.index(i) for i in scene.find_withtag(night.TAG))
standing = [order.index(i) for i in scene.find_withtag("occluder")]
check("the night is over the standing pieces", standing and low > max(standing), (low, max(standing or [0])))
labels = [order.index(i) for i in night.plates(app, scene)]
check("the name plates are over the night", labels and min(labels) > max(order.index(i) for i in scene.find_withtag(
    night.TAG)), labels)
check("the scanner rests", app.scanner.resting is True)
ticks, step = [0], app.tick_loop.step


def counted():
    ticks[0] += 1
    step()


app.tick_loop.step = counted
pump(2.0)
check("at rest the tick slows", app._rest.next_ms == rest.REST_MS and ticks[0] <= 2.0 * 1000 / rest.REST_MS + 2,
      (app._rest.next_ms, ticks[0]))
before = night.night_for(scene)._frame
pump(0.6)
check("a still frame writes nothing", night.night_for(scene)._frame is before)

bot = AgentInfo(agent_id="bot:lamp-keeper", name="Lamp Keeper", status="busy", source="bot", project="crew")
extra[bot.agent_id] = bot
pump(1.0)
book = next(v for v in vars(app).values() if type(v).__name__ == "PlaceBook")
where = hall_of(book).room_of(bot.agent_id)
pump(rest.FADE_S["shift"] + 0.5)
items = night.night_for(scene)._items
check("a working bot's room lights up", where and ("room", where) not in items and ("halo", where) in items,
      (where, sorted(items)))

extra[claude.agent_id] = claude
pump(rest.FADE_S["dawn"] + 0.6)
check("a session at work wakes the map", not scene.find_withtag(night.TAG), scene.find_withtag(night.TAG))
check("awake: full rate again", app._rest.next_ms == rest.full_ms() and app.scanner.resting is False)
app.root.destroy()
print("done")
