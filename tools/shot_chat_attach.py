"""CHAT-ATTACH.4 evidence: the attachment card, the room panel with the «new» file and the ``@`` list, at 400 and
1366 px.

Made-up task in a temporary data folder and vault; no CLI starts (the file goes in through the Attach path with a
stand-in for the file dialog). Run under Xvfb:

    xvfb-run -a python tools/shot_chat_attach.py <out-dir>

Writes ``attach-<w>.png`` (the card; at 1366 the room panel beside it), ``files-400.png`` (the panel opened over the
docked chat) and ``at-list-<w>.png`` (``@`` typed, the list open) for each width.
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
FILES = {
    "TASK.md": "# Configurar dungeon y registro de actividad\n\nCada sala guarda sus últimos eventos.\n",
    "resources/esquema-eventos.png": b"\x89PNG\r\n\x1a\n" + b"\0" * 900,
    "resources/dungeon-map.md": "Mapa del dungeon: la sala norte y la cripta comparten registro.\n",
}
DROPPED = ("registro-actividad.md", "## Formato\n\n- 17:42 · sala norte · el goblin abre la puerta\n" * 30)


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "chat-attach-shots")
    out.mkdir(parents=True, exist_ok=True)
    base = Path(tempfile.mkdtemp(prefix="chat-attach-"))
    try:
        film(base, out)
    finally:
        shutil.rmtree(base, ignore_errors=True)
    print("wrote", ", ".join(p.name for p in sorted(out.iterdir()) if p.is_file()))


def film(base: Path, out: Path) -> None:
    import tkinter as tk
    from types import SimpleNamespace

    from PIL import ImageGrab

    from chat_window import ChatWindow
    from cli_avatars.app.bubble_pane import BubblePane
    from registry import facade, task_chats
    from shot_chat_bubbles import seed
    from topics import set_topic

    data, vault, desk = base / "data", base / "vault", base / "escritorio"
    desk.mkdir(parents=True)
    facade.use_vault(vault)
    set_topic(data, "torre-norte", title="Torre norte", project="dungeon-demo", status="open")
    reg = facade.Registry(data)
    card = reg.task_create("dungeon-demo", "Configurar dungeon y registro de actividad", topic="torre-norte")
    reg.task_note(card["id"], "Tope de 200 eventos por sala; los más viejos salen primero.")
    room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
    reg.task_get(card["id"])
    note = Path(reg.store._paths[card["id"]])
    folder = note.parent / note.stem
    for name, body in FILES.items():
        (folder / name).parent.mkdir(parents=True, exist_ok=True)
        if isinstance(body, bytes):
            (folder / name).write_bytes(body)
        else:
            (folder / name).write_text(body, encoding="utf-8")
    seed(data, room, many=False)
    dropped = desk / DROPPED[0]
    dropped.write_text(DROPPED[1], encoding="utf-8")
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
        pane._show()
        pane._reload()
        window._entry.refresh()
        settle()
        pane.attach.pick_files = lambda: [str(dropped)]
        if width == 400:
            pane.attach.pick()
        else:
            pane.attach.new[room] = {"resources/" + DROPPED[0]}
            pane.attach.refresh()
        settle()
        grab(f"attach-{width}.png", host)
        if width == 400:
            pane.attach.toggle()
            settle()
            grab("files-400.png", host)
            pane.attach.toggle()
        box = window._entry
        box.delete(0, "end")
        box.text.focus_force()
        box.text.insert("insert", "Sigue el formato de @re")
        box.text.event_generate("<KeyRelease-e>", when="now")
        settle()
        grab(f"at-list-{width}.png", host)
        pane.attach.mentions.close()
        box.delete(0, "end")
    root.destroy()
    facade.use_vault(None)


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    main()
