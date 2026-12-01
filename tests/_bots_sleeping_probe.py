"""Child process for ``test_bots_sleeping``: the Bots dock's "Sleeping (N)" row and its toggle.

    python tests/_bots_sleeping_probe.py <repo root> <temp dir>

Prints ``ok <check>``; a failed check exits 1. Exit 77 when Tk has no display.
"""

import json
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

from bots.roster import Bot, Group  # noqa: E402
from bots.status import BotStatus  # noqa: E402
from cli_avatars.app import bots_ui  # noqa: E402

failed = []


def check(name, ok, detail=""):
    print(f"{'ok' if ok else 'FAIL'} {name}{'' if ok else f' {detail}'}")
    if not ok:
        failed.append(name)


group = Group("g1", "Tide pool", False, 0)
rows = [(Bot(f"b{i}", name, "", "g1", "caine"), BotStatus(f"b{i}", "busy", "", "", 0.0))
        for i, name in enumerate(["Kelp Clerk", "Shell Sort", "Crab Scout"])]
asleep = {"b1", "b2"}
service = SimpleNamespace(sections=lambda: [(group, rows)], hidden=lambda bot_id: bot_id in asleep)
config_path = Path(sys.argv[2]) / "config.json"
app = SimpleNamespace(bots=service, config={}, _config_path=config_path, _rooms_sig="x")
parent = tk.Frame(root)


def render(_force=True):
    for child in parent.winfo_children():
        child.destroy()
    bots_ui.render_bot_sections(app, parent)


app._update_rooms_win = render


def widgets():
    found, todo = [], [parent]
    while todo:
        for child in todo.pop(0).winfo_children():
            todo.append(child)
            if isinstance(child, (tk.Label, tk.Button)):
                found.append(child)
    return found


def texts():
    return [w.cget("text") for w in widgets()]


def sleeping_row():
    return [w for w in widgets() if "Sleeping" in w.cget("text")]


def saved():
    try:
        return json.loads(config_path.read_text(encoding="utf-8")).get("bots", {}).get("show_sleeping")
    except (OSError, ValueError):
        return None


render()
row = sleeping_row()
check("one row counts the sleeping bots", len(row) == 1 and row[0].cget("text").endswith("Sleeping (2)"), texts())
names = " ".join(texts())
check("sleeping bots are not listed one by one",
      "Kelp Clerk" in names and "Shell Sort" not in names and "Crab Scout" not in names, names)
if row:
    row[0].invoke()
names = " ".join(texts())
check("click shows them and saves", "Shell Sort" in names and "Crab Scout" in names and saved() is True
      and app.config.get("bots", {}).get("show_sleeping") is True, (names, saved()))
row = sleeping_row()
if row:
    row[0].invoke()
names = " ".join(texts())
check("click again hides them and saves", "Shell Sort" not in names and saved() is False, (names, saved()))
asleep.clear()
render()
check("no sleeping bots no row", not sleeping_row() and "Shell Sort" in " ".join(texts()), texts())
root.destroy()
raise SystemExit(1 if failed else 0)
