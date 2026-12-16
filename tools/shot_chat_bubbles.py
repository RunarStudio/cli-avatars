"""CHAT-BUBBLES.2 evidence: a task chat as bubbles at 400 and 1366 px: the chat, an answer streaming with Stop, and a
500-message chat scrolled into the middle.

Made-up task in a temporary data folder; no CLI starts (the streaming bubble is fed its events). Run under Xvfb:

    xvfb-run -a python tools/shot_chat_bubbles.py <out-dir>

Writes ``chat-<w>.png``, ``streaming-<w>.png`` and ``scroll500-<w>.png`` for each width.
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
TALK = [
    ("You", "owner", "", "17:42", "Quiero que el dungeon muestre un registro de actividad por sala. "
                                  "¿Por dónde empezamos?", "speech"),
    ("Claude", "cli", "claude", "17:42", "Read TASK.md", "tool"),
    ("Claude", "cli", "claude", "17:42", "Revisé TASK.md y las decisiones. Propongo tres pasos: un buffer circular "
                                         "por sala en activity.py, un panel Registro en la sala del mapa y una línea "
                                         "resumida en chat.md por cada evento.", "speech"),
    ("Claude", "cli", "claude", "17:42", "result: ok · 1200 in / 340 out tokens", "ok"),
    ("You", "owner", "", "17:44", "Bien. Empieza por el buffer y deja el panel para después.", "speech"),
    ("Grok", "cli", "grok", "17:45", "Ojo: con un tope de 200 eventos por sala el buffer cabe en memoria de sobra.",
     "speech"),
    ("Grok", "cli", "grok", "17:45", "result: ok", "ok"),
]


def _ts(clock: str) -> float:
    hour, minute = (int(x) for x in clock.split(":"))
    now = time.localtime()
    return time.mktime((now.tm_year, now.tm_mon, now.tm_mday, hour, minute, 0, 0, 0, -1))


def seed(data: Path, room: str, many: bool) -> None:
    from chat_context.store import ChatStore, Entry

    store = ChatStore.channel(data, room)
    if many:
        for n in range(500 - len(TALK) + 3):
            owner = n % 2 == 0
            store.append(Entry(who="You" if owner else "Claude", role="owner" if owner else "cli",
                               cli="claude", ts=_ts("09:00") + n * 60,
                               text=f"Mensaje {n}: " + ("la ronda de la torre norte sigue en calma. " * (1 + n % 4))))
    for who, role, cli, clock, text, kind in TALK:
        store.append(Entry(who=who, role=role, cli=cli or "claude", text=text, kind=kind, ts=_ts(clock)))


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "chat-bubbles-shots")
    out.mkdir(parents=True, exist_ok=True)
    base = Path(tempfile.mkdtemp(prefix="chat-bubbles-"))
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
    from topics import set_topic

    data = base / "data"
    set_topic(data, "torre-norte", title="Torre norte", project="dungeon-demo", status="open")
    reg = facade.Registry(data)
    card = reg.task_create("dungeon-demo", "Configurar dungeon y registro de actividad", topic="torre-norte")
    rooms = [task_chats.start_chat(reg, card["id"], "claude")[1]["room"] for _ in range(2)]
    seed(data, rooms[0], many=False)
    seed(data, rooms[1], many=True)
    root = tk.Tk()
    root.withdraw()
    app = SimpleNamespace(config={"chat": {"bubbles": True}})
    window = ChatWindow(root, directory=data, agents=[], config=lambda: app.config, room_pane=BubblePane)

    def show(room: str, width: int) -> object:
        window.open(topic_id=room)
        window.win.geometry(f"{width}x760+0+0")
        window.win.lift()
        pane = window._room
        pane.target = "claude"
        pane._show()
        pane._reload()
        settle(pane._view)
        return pane

    def settle(view) -> None:
        for _ in range(400):
            root.update()
            if not view.pending() and not view._pumping and view._resize_job is None:
                break
            time.sleep(0.01)
        for _ in range(4):
            root.update()

    def grab(name: str) -> None:
        win = window.win
        x, y = win.winfo_rootx(), win.winfo_rooty()
        ImageGrab.grab(bbox=(x, y, x + win.winfo_width(), y + win.winfo_height()),
                       xdisplay=os.environ.get("DISPLAY")).save(out / name)

    for width in WIDTHS:
        pane = show(rooms[0], width)
        grab(f"chat-{width}.png")
        view, vm = pane._view, pane._vm
        view.apply(vm.said("Perfecto, adelante con activity.py.", clock="17:46"))
        view.apply(vm.begin("claude", clock="17:46"))
        view.apply(vm.delta("claude", "Edit activity.py", "tool"))
        view.apply(vm.delta("claude", "Empiezo por activity.py: añado un ActivityLog con tope de 200 por sala y "
                                      "una función que resume cada evento en una línea"))
        settle(view)
        grab(f"streaming-{width}.png")
        pane = show(rooms[1], width)
        view = pane._view
        view.scroll("moveto", 0.45)
        settle(view)
        grab(f"scroll500-{width}.png")
    root.destroy()


if __name__ == "__main__":
    main()
