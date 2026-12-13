"""UI-FORGE part B evidence: the Kanban window with Archive completed and a task's kept notes, then after the click.

Reuses ``shot_room_titles``' temporary vault and data folder; made-up tasks and notes only. Under Xvfb:

    xvfb-run -a -s "-screen 0 1600x1000x24" python tools/shot_ui_forge_tasks.py <out-dir>
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import shot_room_titles as base  # noqa: E402
from shot_ui_forge import grab  # noqa: E402


def main() -> None:
    from cli_avatars.app.tasks_view import board_cards
    from registry.facade import Registry

    out = Path(sys.argv[1] if len(sys.argv) > 1 else "ui-forge-tasks")
    out.mkdir(parents=True, exist_ok=True)
    app = base.stage()
    base.settle(app, 4.0)
    data = app._chat_directory()
    registry = Registry(data)
    cards = sorted(board_cards(data), key=lambda c: c["title"])
    pick = next(c for c in cards if c["column"] == "doing")
    for card in [c for c in cards if c["column"] == "todo"][:2]:
        registry.task_move(card["id"], "done")
    registry.task_note(pick["id"], "The north gate key hangs by the well.")
    registry.task_note(pick["id"], "Ask the smith about the second anvil before Friday.")
    app.dungeon.show_center("tasks")
    top = app.dungeon._kanban
    top.geometry("1180x700+60+60")
    panel = app._tasks_panel
    panel.open_card(pick["id"])
    base.settle(app, 2.0)
    sheet, notes = panel.card_panel.sheet, panel.card_panel.notes
    panel.card_panel.view.yview_moveto(max(0.0, (notes.list.winfo_y() - 220) / max(1, sheet.winfo_height())))
    base.settle(app, 2.0)
    grab(top, out / "kanban-notes.png")
    app.dungeon._kanban_archive.invoke()
    base.settle(app, 2.0)
    grab(top, out / "kanban-archived.png")
    app.root.destroy()


if __name__ == "__main__":
    main()
