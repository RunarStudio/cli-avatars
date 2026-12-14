"""Child process for ``test_ui_forge``: the Dungeon off-screen with a vault. Exit 77 when Tk has no display.

    python tests/_ui_forge_probe.py <repo root> <seeded data dir> <work folder> <doing card id>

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

from cli_avatars.app import chat, mail_panel  # noqa: E402
from cli_avatars.app.dungeon_window import DungeonWindow  # noqa: E402
from cli_avatars.app.toolbar_widgets import Tab  # noqa: E402
from vault import layout  # noqa: E402

DATA, WORK, WIRE = sys.argv[2], Path(sys.argv[3]), sys.argv[4]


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


vault = WORK / "vault"
layout.create(vault)
app = SimpleNamespace(
    root=root, config={"vault": {"root": str(vault)}}, desktop_escape=False, _quit=noop,
    _toggle_chat=noop, _create_hud_win=noop, _chat_window=SimpleNamespace(_topic_id="quiet"),
    _chat_directory=lambda: DATA,
)
view = app.dungeon = DungeonWindow(app)
view.build(offscreen=True)
root.deiconify()
root.geometry("1200x700")
root.update()

check("no tab strip", not [w for w in tree(view._mid) if isinstance(w, Tab)] and not hasattr(view, "_tab_tasks"))
check("map in the middle", view._center == "dungeon" and view.scene.winfo_manager() == "pack"
      and view._back.winfo_manager() == "")
menu = view._more_menu
labels = [menu.entrycget(i, "label") for i in range(menu.index("end") + 1) if menu.type(i) != "separator"]
check("more menu", labels == ["Throne", "Recap", "Mailroom", "Repos", "Projects", "Memory", "Sessions", "Memory map", "Foro", "Log", "PARA", "Map editor"],
      str(labels))
for i, name in enumerate(("throne", "recap", "mailroom", "repos", "projects", "memory", "sessions", "memmap", "forum", "log", "para")):
    menu.invoke(i)
    root.update()
    check(f"{name} opens", view._center == name and view._back.winfo_manager() == "pack"
          and view.scene.winfo_manager() == "", view._center)
    view._back_btn.invoke()
    root.update()
    check(f"{name} back to the map", view._center == "dungeon" and view.scene.winfo_manager() == "pack"
          and view._back.winfo_manager() == "")

app._mail_state = {"items": [], "unsorted": [], "count": 3, "held": 0}
mail_panel.paint(app)
check("mail count in the menu", menu.entrycget(2, "label") == "Mailroom (3)", menu.entrycget(2, "label"))

app._tasks_btn.invoke()
root.update()
top = getattr(view, "_kanban", None)
check("kanban window", isinstance(top, tk.Toplevel) and top.state() == "normal" and view._center == "dungeon"
      and view.scene.winfo_manager() == "pack")
panel = app._tasks_panel
check("board inside", panel.headers["todo"].winfo_toplevel() is top)
check("empty chat topic opens every topic", panel._topic_pick == "*" and panel.card_count("todo") == 4,
      f"{panel._topic_pick} {panel.card_count('todo')}")
rows = list(view._kanban_copy)
check("open tasks listed", len(rows) == 7 and rows[0] == WIRE, str(rows))
view._kanban_copy[WIRE].invoke()
root.update()
check("copy id", root.clipboard_get() == WIRE, root.clipboard_get())
listed = view._kanban_text.get("1.0", "end")
check("short id shown", WIRE[:8] + "…" in listed and WIRE not in listed, listed[:200])
top.focus_force()
root.update()
top.event_generate("<Escape>")
root.update()
check("escape closes kanban", top.state() == "withdrawn" and view._center == "dungeon")
view.show_center("tasks")
root.update()
check("reopens", view._kanban is top and top.state() == "normal")

view._apply_saved_docks(None, 1200)
root.update()
check("chat hidden by default", not view._right_open and view._right.winfo_manager() == "" and not app._chat_shown
      and view._center == "dungeon")
view.set_right(True, "chat")
root.update()
check("chat toggle shows it", view._right_open and view._right.winfo_manager() == "pack")
app._chat_window.hide, app._paint_chat_button = noop, noop
chat._close_chat(app)
root.update()
check("chat toggle hides it again", not view._right_open and view._right.winfo_manager() == "" and not app._chat_shown)
root.destroy()
print("ok done")
