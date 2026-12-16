"""CHAT-COMPOSER.3 evidence: the multiline composer and the «using» line at 400 and 1366 px, the line closed and open.

Made-up task in a temporary data folder and vault; no CLI starts (the line is fed the retriever's real answer for the
typed message). Run under Xvfb:

    xvfb-run -a python tools/shot_chat_composer.py <out-dir>

Writes ``composer-<w>.png`` (line closed) and ``using-open-<w>.png`` (its detail open) for each width; 400 px is the
chat docked in the app, 1366 px its own window.
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

WIDTHS = (400, 1366)
DRAFT = "Perfecto. Empieza por el buffer de activity.py\ny deja el panel del mapa para después."
FILES = {
    "TASK.md": "# Configurar dungeon y registro de actividad\n\nCada sala guarda sus últimos eventos.\n",
    "resources/activity.py": "class ActivityLog:\n    \"\"\"Buffer circular de eventos por sala, tope 200.\"\"\"\n",
    "resources/dungeon-map.md": "Mapa del dungeon: la sala norte y la cripta comparten registro de actividad.\n",
    "chat.md": "# registro\n\n### 17:42 · You\n\nQuiero un registro de actividad por sala.\n\n"
               "### 17:42 · Claude\n\nPropongo un buffer circular en activity.py y un panel en el mapa.\n\n",
}


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "chat-composer-shots")
    out.mkdir(parents=True, exist_ok=True)
    base = Path(tempfile.mkdtemp(prefix="chat-composer-"))
    try:
        film(base, out)
    finally:
        shutil.rmtree(base, ignore_errors=True)
    print("wrote", ", ".join(p.name for p in sorted(out.iterdir()) if p.is_file()))


def film(base: Path, out: Path) -> None:
    import tkinter as tk
    from types import SimpleNamespace

    from PIL import ImageGrab

    from chat_context import rooms
    from chat_window import ChatWindow
    from cli_avatars.app.bubble_pane import BubblePane
    from registry import facade, task_chats
    from shot_chat_bubbles import seed
    from topics import set_topic

    data, vault = base / "data", base / "vault"
    facade.use_vault(vault)
    set_topic(data, "torre-norte", title="Torre norte", project="dungeon-demo", status="open")
    reg = facade.Registry(data)
    card = reg.task_create("dungeon-demo", "Configurar dungeon y registro de actividad", topic="torre-norte")
    reg.task_note(card["id"], "Tope de 200 eventos por sala; los más viejos salen primero.")
    reg.change(card["id"], lambda c: {**c, "summary": "done: TASK.md revisado | now: activity.py | next: panel"},
               "claude")
    room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
    reg.task_get(card["id"])
    note = Path(reg.store._paths[card["id"]])
    folder = note.parent / note.stem
    for name, text in FILES.items():
        (folder / name).parent.mkdir(parents=True, exist_ok=True)
        (folder / name).write_text(text, encoding="utf-8")
    seed(data, room, many=False)
    root = tk.Tk()
    root.withdraw()
    app = SimpleNamespace(config={"chat": {"bubbles": True, "index": True}, "vault": {"root": str(vault)}})
    dock = tk.Toplevel(root, bg="#0d0d1a")
    dock.geometry("400x760+0+0")
    frame = tk.Frame(dock, bg="#0d0d1a")
    frame.pack(fill="both", expand=True)
    windows = {400: ChatWindow(root, directory=data, agents=[], config=lambda: app.config, room_pane=BubblePane,
                               container=frame),
               1366: ChatWindow(root, directory=data, agents=[], config=lambda: app.config, room_pane=BubblePane)}

    def settle() -> None:
        for _ in range(60):
            root.update()
            time.sleep(0.01)

    def grab(name: str, win) -> None:
        x, y = win.winfo_rootx(), win.winfo_rooty()
        ImageGrab.grab(bbox=(x, y, x + win.winfo_width(), y + win.winfo_height()),
                       xdisplay=os.environ.get("DISPLAY")).save(out / name)

    found = rooms.build(data, app.config, room, DRAFT, None)
    for width in WIDTHS:
        window = windows[width]
        window.open(topic_id=room)
        host = dock if width == 400 else window.win
        if width != 400:
            dock.withdraw()
            host.geometry(f"{width}x760+0+0")
        host.lift()
        pane = window._room
        pane.target = "claude"
        pane._using[room] = pane._vm.using(found)
        pane._show()
        pane._reload()
        window._entry.refresh()
        window._entry.delete(0, "end")
        window._entry.insert(0, DRAFT)
        window._entry.focus_set()
        settle()
        grab(f"composer-{width}.png", host)
        pane._using_line.toggle()
        settle()
        grab(f"using-open-{width}.png", host)
        pane._using_line.toggle()
    root.destroy()
    facade.use_vault(None)


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    main()
