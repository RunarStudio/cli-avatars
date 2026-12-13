"""Child process for ``test_ui_forge_tasks``: the Kanban window off-screen. Exit 77 when Tk has no display.

    python tests/_ui_forge_tasks_probe.py <repo root> <seeded data dir> <work folder> <done card id> <doing card id>

Prints ``ok <check>`` per check; any failed check exits 1.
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

from cli_avatars.app import kanban_window  # noqa: E402
from cli_avatars.app.dungeon_window import DungeonWindow  # noqa: E402
from cli_avatars.app.tasks_view import board_cards  # noqa: E402
from registry.facade import Registry  # noqa: E402

DATA, WORK, SHIP, WIRE = sys.argv[2], Path(sys.argv[3]), sys.argv[4], sys.argv[5]


def check(name: str, ok: bool, detail: str = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def noop(*_args, **_kwargs) -> None:
    return None


def live() -> set[str]:
    return {c["id"] for c in board_cards(DATA)}


app = SimpleNamespace(
    root=root, config={}, desktop_escape=False, _quit=noop, _toggle_chat=noop, _create_hud_win=noop,
    _chat_window=SimpleNamespace(_topic_id="quiet"), _chat_directory=lambda: DATA,
)
view = app.dungeon = DungeonWindow(app)
view.build(offscreen=True)
root.deiconify()
root.geometry("1200x700")
root.update()
view.show_center("tasks")
root.update()
top = view._kanban
button = view._kanban_archive
check("archive button in the kanban", button.winfo_toplevel() is top and button.cget("text") == "Archive completed")

panel = app._tasks_panel
panel.open_card(WIRE)
root.update()
notes = panel.card_panel.notes
notes.entry.insert(0, "Rope is in the cellar")
notes.add.invoke()
root.update()
check("note saved", [n["text"] for n in Registry(DATA).task_get(WIRE)["notes"]] == ["Rope is in the cellar"])
check("note shown", "Rope is in the cellar" in notes.shown() and notes.entry.get() == "")

button.invoke()
root.update()
check("archive completed", SHIP not in live() and WIRE in live())
undo = view._kanban_undo
check("undo offered", undo.winfo_manager() != "" and "2" in undo.cget("text"), undo.cget("text"))
undo.invoke()
root.update()
check("undo brings them back", SHIP in live() and undo.winfo_manager() == "")

panel.act("archive", WIRE)
root.update()
check("closed card leaves the board", WIRE not in live() and not panel.card_panel.open)
kanban_window.refresh_list(view)
root.update()
check("closed card listed to reopen", WIRE in view._kanban_reopen)
view._kanban_reopen[WIRE].invoke()
root.update()
check("reopen", WIRE in live() and panel.card_panel.open and panel.card_panel.card["id"] == WIRE)
check("notes after reopen", "Rope is in the cellar" in panel.card_panel.notes.shown())
root.destroy()
print("ok done")
