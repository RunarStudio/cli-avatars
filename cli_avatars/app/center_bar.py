"""UI-FORGE: the Dungeon map is the main view; no row of tabs above it.

Tasks (the Kanban window) and ⋯ (every other view) sit with the panel toggles. A view opened in the centre gets a
slim bar with ◂ Dungeon and its name; Escape goes back to the map too.
"""

from __future__ import annotations

import tkinter as tk

from cli_avatars.app import toolbar_kit as kit
from cli_avatars.app.toolbar_widgets import control

_BAR = "#111018"
_TABS = "#0c0a10"
_INK = "#e8e6f4"
_GOLD = "#ffcf4a"


def mount_controls(view, panels) -> None:
    """Tasks and the ⋯ menu in the PANELS group."""
    from cli_avatars.app.tiers import vault_root

    app = view.app
    app._tasks_btn = control(panels, "board", text="Tasks", command=lambda: view.show_center("tasks"))
    menu = tk.Menu(panels, tearoff=0, bg=_BAR, fg=_INK)
    views = kit.more_views(vault_root(getattr(app, "config", None)) is not None)
    for name, label in views:
        menu.add_command(label=label, command=lambda n=name: view.show_center(n))
    if vault_root(getattr(app, "config", None)) is not None:  # DUNGEON-MAP.6: drag rooms on the map
        from cli_avatars.app import map_editor_view

        view._edit_var = tk.BooleanVar(master=panels, value=False)
        menu.add_separator()
        def edit() -> None:
            view.show_center("dungeon")
            map_editor_view.toggle(app, view._edit_var.get())

        menu.add_checkbutton(label="Map editor", variable=view._edit_var, command=edit)
    view._more_menu, view._more_names = menu, [name for name, _label in views]
    view._more_btn = control(panels, "more", text="", menu=menu)


def mount_back(view) -> None:
    """The bar above a view in the centre; packed only off the map."""
    bar = tk.Frame(view._mid, bg=_TABS)
    view._back_btn = control(bar, "dungeon", text="◂ Dungeon", command=lambda: view.show_center("dungeon"))
    view._back_btn.pack(side="left", padx=6, pady=3)
    view._back_title = tk.Label(bar, text="", bg=_TABS, fg=_GOLD, font="DungeonTitle")
    view._back_title.pack(side="left", padx=8)
    view._back = bar


def sync(view) -> None:
    """The back bar over the view in the centre, named; gone on the map."""
    bar = view._back
    bar.pack_forget()
    if view._center == "dungeon":
        return
    names = dict(kit.more_views(True), skins="Skins")
    view._back_title.config(text=names.get(view._center, view._center.title()))
    shown = view._mid.pack_slaves()
    if shown:
        bar.pack(fill="x", before=shown[0])
    else:
        bar.pack(fill="x")


def relabel(view, name: str, label: str) -> None:
    """A ⋯ entry's words (the Mailroom's count)."""
    names = getattr(view, "_more_names", None)
    if not names or name not in names:
        return
    menu, i = view._more_menu, names.index(name)
    if menu.entrycget(i, "label") != label:
        menu.entryconfigure(i, label=label)
