"""CHAT-DIGEST.6 evidence: the «using» detail with the thread's latest digest, a fresh turn against a resumed one.

Made-up task in a temporary data folder and vault; no CLI starts (turn 1's reply, with its ``TASK digest:`` line, is
stored as the pane would; each «using» line is the retriever's real answer for that turn). Run under Xvfb:

    xvfb-run -a python tools/shot_chat_digest.py <out-dir>

Writes ``fresh-open-<w>.png`` (turn 1, a fresh session: everything relevant), ``resumed-<w>.png`` (turn 2 resumes it:
the line closed) and ``resumed-open-<w>.png`` (its detail: the digest and only the delta) for 400 and 1366 px.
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
SESSION = "claude|5e551011-0000-4000-8000-000000000001"
ASK_1 = "¿Cuántos eventos guarda activity.py por sala?"
REPLY_1 = ("El buffer de activity.py guarda 200 eventos por sala; los más viejos salen primero.\n"
           "TASK digest: buffer circular de 200 eventos por sala en activity.py; falta el panel del mapa")
ASK_2 = "Ahora el panel del mapa: ¿cada cuánto lee activity.py?"
FILES = {
    "TASK.md": "# Configurar dungeon y registro de actividad\n\nCada sala guarda sus últimos eventos.\n",
    "resources/activity.py": "class ActivityLog:\n    \"\"\"Buffer circular de eventos por sala, tope 200.\"\"\"\n",
    "resources/dungeon-map.md": "Mapa del dungeon: la sala norte y la cripta comparten registro de actividad.\n",
}


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "chat-digest-shots")
    out.mkdir(parents=True, exist_ok=True)
    base = Path(tempfile.mkdtemp(prefix="chat-digest-"))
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
    from chat_context.store import ChatStore, Entry
    from chat_window import ChatWindow
    from cli_avatars.app.bubble_pane import BubblePane
    from registry import facade, task_chats
    from topics import set_topic

    data, vault = base / "data", base / "vault"
    facade.use_vault(vault)
    set_topic(data, "torre-norte", title="Torre norte", project="dungeon-demo", status="open")
    reg = facade.Registry(data)
    card = reg.task_create("dungeon-demo", "Configurar dungeon y registro de actividad", topic="torre-norte")
    reg.task_note(card["id"], "Tope de 200 eventos por sala en el registro de actividad.")
    room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
    reg.task_get(card["id"])
    note = Path(reg.store._paths[card["id"]])
    folder = note.parent / note.stem
    for name, text in FILES.items():
        (folder / name).parent.mkdir(parents=True, exist_ok=True)
        (folder / name).write_text(text, encoding="utf-8")
    config = {"chat": {"bubbles": True, "index": True}, "vault": {"root": str(vault)}}
    store = ChatStore.channel(data, room)

    store.append(Entry(who="You", role="owner", cli="claude", text=ASK_1))
    fresh = rooms.build(data, config, room, ASK_1, SESSION)
    rooms.mark(fresh)
    store.append(Entry(who="Claude", role="cli", cli="claude", text=REPLY_1))
    rooms.digest(data, config, room, [REPLY_1])
    reg.task_note(card["id"], "El panel del mapa lee el buffer cada 2 s, sin bloquear la ventana.")
    store.append(Entry(who="You", role="owner", cli="claude", text=ASK_2))
    resumed = rooms.build(data, config, room, ASK_2, SESSION)

    root = tk.Tk()
    root.withdraw()
    app = SimpleNamespace(config=config)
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
        pane.refresh_flag()
        for name, found in (("fresh", fresh), ("resumed", resumed)):
            pane._using[room] = pane._vm.using(found)
            pane._show()
            pane._reload()
            settle()
            pane.attach.show()
            settle()
            if name == "resumed":
                grab(f"resumed-{width}.png", host)
            pane._using_line.toggle()
            settle()
            grab(f"{name}-open-{width}.png", host)
            pane._using_line.toggle()
    root.destroy()
    facade.use_vault(None)


if __name__ == "__main__":
    main()
