"""RESOURCE-SAFETY Settings rows: CLIs at once, the RAM limit and when an idle CLI may be closed."""

from __future__ import annotations

import tkinter as tk

import text_fonts as fonts
from cli_avatars.app import resources
from cli_avatars.app.config_file import save_config_with

CLIS = {str(n): n for n in range(1, 7)}
LIMITS = {"Auto (a quarter of RAM)": 0, "2 GB": 2048, "4 GB": 4096, "6 GB": 6144, "8 GB": 8192}
IDLE = {"5 min": 5, "10 min": 10, "20 min": 20, "45 min": 45}


def save(app, **changes) -> None:
    """Keep ``changes`` in memory and in config.json; a new CLI cap applies at once."""
    app.config = resources.with_resources(getattr(app, "config", {}), **changes)
    path = getattr(app, "_config_path", None)
    if path is not None:
        save_config_with(path, lambda parsed: resources.with_resources(parsed, **changes))
    if "max_clis" in changes:
        from chat_window import room_tools

        room_tools().set_cap(changes["max_clis"])


def mount(app, parent) -> dict:
    """Three rows under "When I close"; returns their variables by config key."""
    current = resources.resource_settings(getattr(app, "config", {}))
    rows = (
        ("max_clis", "CLIs at once", CLIS, current.max_clis),
        ("ram_limit_mb", "RAM limit", LIMITS, current.ram_limit_mb),
        ("idle_close_min", "Close idle after", IDLE, current.idle_close_min),
    )
    found = {}
    for key, label, choices, value in rows:
        shown = next((k for k, v in choices.items() if v == value), f"{value}")
        found[key] = _row(app, parent, key, label, choices, shown)
    return found


def _row(app, parent, key: str, label: str, choices: dict, shown: str) -> tk.StringVar:
    bg, fg, sel, font = "#0d0d1a", "#aaccff", "#223366", fonts.face(9)
    var = tk.StringVar(parent, shown)

    def _save(*_args):
        if var.get() in choices:
            save(app, **{key: choices[var.get()]})

    var.trace_add("write", _save)
    row = tk.Frame(parent, bg=bg, pady=3)
    row.pack(fill="x", padx=12)
    tk.Label(row, text=label, bg=bg, fg=fg, font=font, width=18, anchor="w").pack(side="left")
    menu = tk.OptionMenu(row, var, *choices)
    menu.config(bg=sel, fg=fg, activebackground="#334477", activeforeground="white", font=font,
                highlightthickness=0, bd=0)
    menu["menu"].config(bg=sel, fg=fg, font=font)
    menu.pack(side="left")
    return var
