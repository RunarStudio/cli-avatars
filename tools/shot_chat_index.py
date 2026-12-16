"""CHAT-INDEX.1 evidence: the Settings flag, the chat dock's two buttons and the read-only «What would be sent».

Made-up task in a temporary vault and data folder; nothing is sent and no CLI starts. Run it under Xvfb:

    xvfb-run -a python tools/shot_chat_index.py <out-dir>

Writes ``settings-flag.png``, ``dock-buttons.png`` and ``preview.png``.
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))


def seed(base: Path) -> tuple[Path, str]:
    """A vault-backed task with a room folder, a note and a second, unrelated task; the data dir and chat room."""
    from registry import facade, task_chats
    from topics import set_topic

    data = base / "data"
    facade.use_vault(base / "vault")
    set_topic(data, "faro-norte", title="Faro norte", project="faro-demo", status="open")
    reg = facade.Registry(data)
    card = reg.task_create("faro-demo", "Encender el faro", body="Cambiar la mecha antes de la tormenta.",
                           topic="faro-norte")
    reg.task_note(card["id"], "Pedimos mecha de algodón trenzado al almacén del puerto.")
    other = reg.task_create("faro-demo", "Pintar la barca", body="Barniz marino azul, dos capas.", topic="faro-norte")
    reg.task_note(other["id"], "El barniz tarda un día en secar.")
    room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
    task_chats.apply_reply(data, room, ["TASK summary done: lente limpia | now: cambiar la mecha | next: probar "
                                        "al anochecer"])
    folder = base / "vault" / "1-Projects" / "faro-demo" / "tasks" / "encender-el-faro"
    (folder / "resources").mkdir(parents=True, exist_ok=True)
    (folder / "chat.md").write_text("# encender-el-faro\n\n### 10:00 · You\n\n¿Qué mecha compramos?\n\n"
                                    "### 10:02 · Claude\n\nLa de algodón trenzado: dura más con queroseno.\n\n",
                                    encoding="utf-8")
    (folder / "resources" / "mechas.md").write_text("Mecha de algodón trenzado: 12 mm, para la lámpara grande.\n",
                                                    encoding="utf-8")
    (folder / "resources" / "plano-faro.png").write_bytes(b"\x89PNG\r\n\x1a\n" + b"\0" * 2048)
    return data, room


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "chat-index-shots")
    out.mkdir(parents=True, exist_ok=True)
    base = Path(tempfile.mkdtemp(prefix="chat-index-"))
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
    from cli_avatars.app import ctx_preview, orch_settings
    from cli_avatars.app.room_pane import RoomPane

    data, room = seed(base)
    (base / "config.json").write_text("{}", encoding="utf-8")
    root = tk.Tk()
    root.withdraw()
    app = SimpleNamespace(config={}, _config_path=base / "config.json")

    def grab(widget, name: str, last=None) -> None:
        for _ in range(4):
            root.update()
        x, y = widget.winfo_rootx(), widget.winfo_rooty()
        end = last or widget
        box = (x - 4, y - 4, x + widget.winfo_width() + 4, end.winfo_rooty() + end.winfo_height() + 6)
        ImageGrab.grab(bbox=box, xdisplay=os.environ.get("DISPLAY")).save(out / name)

    settings = tk.Toplevel(root, bg=orch_settings.BG)
    settings.geometry("600x760+780+0")
    rows = {**orch_settings.mount(app, settings), **orch_settings.index_row(app, settings)}
    rows["index_box"].invoke()
    window = ChatWindow(root, directory=data, agents=[], config=lambda: app.config, room_pane=RoomPane)
    app._chat_window = window
    window.open(topic_id=room)
    window.refresh(force=True)
    grab(rows["grok_box"], "settings-flag.png", rows["index_note"])
    window._entry.insert(0, "¿Llegó la mecha de algodón para la lámpara?")
    window.win.geometry("760x640+0+0")
    window.win.lift()
    grab(window.win, "dock-buttons.png")
    preview = ctx_preview.show(window._room)
    preview.geometry("640x600+0+0")
    preview.lift()
    grab(preview, "preview.png")
    root.destroy()


if __name__ == "__main__":
    main()
