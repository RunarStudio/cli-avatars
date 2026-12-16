"""CHAT-CARD.5 evidence: the dark task card at 400 and 1366 px: the full card, a pinned note in the «using» detail,
a board card's room files after its first attachment, and the card's sheet in the Tasks tab (flag off and on).

Made-up board card in a temporary data folder, no vault; no CLI starts (the files go in through the Attach path
with a stand-in for the file dialog, and the «using» line is fed what a send would carry). Run under Xvfb:

    xvfb-run -a python tools/shot_chat_card.py <out-dir>

Writes ``card-<w>.png``, ``pinned-<w>.png``, ``files-400.png`` and ``sheet-off-1366.png``/``sheet-on-1366.png``.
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
TITLE = "Configurar dungeon y registro de actividad"
PINS = (("decisions", "Tope de 200 eventos por sala; los más viejos salen primero."),
        ("summary", "El buffer de actividad va antes que el panel Registro."))
FILES = (("registro-actividad.md", "## Formato\n\n- 17:42 · sala norte · el goblin abre la puerta\n" * 30),
         ("esquema-eventos.png", b"\x89PNG\r\n\x1a\n" + b"\0" * 900))
ON = {"chat": {"bubbles": True, "index": True}}


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "chat-card-shots")
    out.mkdir(parents=True, exist_ok=True)
    base = Path(tempfile.mkdtemp(prefix="chat-card-"))
    try:
        film(base, out)
    finally:
        shutil.rmtree(base, ignore_errors=True)
    print("wrote", ", ".join(p.name for p in sorted(out.iterdir()) if p.is_file()))


def board(data: Path) -> tuple[dict, str]:
    """A made-up card in doing, with a summary, two old pack pins and a chat."""
    import context_packs
    from registry import facade, task_chats
    from shot_chat_bubbles import seed
    from topics import set_topic

    facade.use_vault(None)
    set_topic(data, "torre-norte", title="Torre norte", project="dungeon-demo", status="open")
    reg = facade.Registry(data)
    card = reg.task_create("dungeon-demo", TITLE, body="Cada sala guarda sus últimos eventos.", topic="torre-norte")
    reg.task_note(card["id"], "Tope de 200 eventos por sala; los más viejos salen primero.")
    reg.task_move(card["id"], "doing")
    room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
    task_chats.apply(reg, room, card["id"], "summary",
                     "done: buffer por sala | now: activity.py | next: el panel Registro")
    for part, text in PINS:
        context_packs.pin(data, card["id"], part, text)
    seed(data, room, many=False)
    return reg.task_get(card["id"]), room


def film(base: Path, out: Path) -> None:
    import tkinter as tk
    from types import SimpleNamespace

    from PIL import ImageGrab

    from chat_context import rooms
    from chat_window import ChatWindow
    from cli_avatars.app.bubble_pane import BubblePane
    from registry import facade

    data, desk = base / "data", base / "escritorio"
    desk.mkdir(parents=True)
    card, room = board(data)
    picked = []
    for name, body in FILES:
        path = desk / name
        path.write_bytes(body) if isinstance(body, bytes) else path.write_text(body, encoding="utf-8")
        picked.append(str(path))
    root = tk.Tk()
    root.withdraw()
    app = SimpleNamespace(config=dict(ON))
    hosts, windows = {}, {}
    for width in WIDTHS:  # docked or popped out, as the Dungeon mounts it
        hosts[width] = tk.Toplevel(root, bg="#0d0d1a")
        hosts[width].geometry(f"{width}x760+0+0")
        frame = tk.Frame(hosts[width], bg="#0d0d1a")
        frame.pack(fill="both", expand=True)
        windows[width] = ChatWindow(root, directory=data, agents=[], config=lambda: app.config,
                                    room_pane=BubblePane, container=frame)

    def settle() -> None:
        for _ in range(60):
            root.update()
            time.sleep(0.01)

    def grab(name: str, win) -> None:
        win.update_idletasks()
        x, y = win.winfo_rootx(), win.winfo_rooty()
        ImageGrab.grab(bbox=(x, y, x + win.winfo_width(), y + win.winfo_height()),
                       xdisplay=os.environ.get("DISPLAY")).save(out / name)

    for width in WIDTHS:
        window = windows[width]
        window.open(topic_id=room)
        host = hosts[width]
        for other in hosts.values():
            other.withdraw() if other is not host else other.deiconify()
        host.lift()
        pane = window._room
        pane.target = "claude"
        pane._show()
        pane._reload()
        window._entry.refresh()
        settle()
        if width == 400:
            pane.attach.pick_files = lambda: picked
            pane.attach.pick()
        else:
            pane.attach.new[room] = {f"resources/{FILES[0][0]}"}
        found = rooms.build(data, app.config, room, "¿Cuántos eventos guarda cada sala?", None, [])
        pane._using[room] = pane._vm.using(found)
        pane._show_using()
        pane.attach.refresh()
        settle()
        grab(f"card-{width}.png", host)
        pane._using_line.toggle()
        settle()
        grab(f"pinned-{width}.png", host)
        pane._using_line.toggle()
        if width == 400:
            pane.attach.toggle()
            settle()
            grab("files-400.png", host)
            pane.attach.toggle()
    for host in hosts.values():
        host.withdraw()
    sheets(root, data, card, app, settle, grab)
    root.destroy()
    facade.use_vault(None)


def sheets(root, data: Path, card: dict, app, settle, grab) -> None:
    """The Tasks tab with the card open: dev's parchment sheet (flag off), then the dark one (flag on)."""
    import tkinter as tk

    from cli_avatars.app.tasks_panel import TasksPanel

    top = tk.Toplevel(root, bg="#141018")
    top.geometry("1366x760+0+0")
    for name, config in (("sheet-off-1366.png", {}), ("sheet-on-1366.png", dict(ON))):
        app.config = config
        for child in top.winfo_children():
            child.destroy()
        panel = TasksPanel(top, lambda: data, lambda: "torre-norte", config=lambda: app.config)
        panel.refresh(force=True)
        panel.open_card(card["id"])
        top.lift()
        settle()
        grab(name, top)
    top.destroy()


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    main()
