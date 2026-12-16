"""Child process for ``test_chat_index``: the Settings flag, Copy context and «What would be sent». Exit 77 without Tk.

    python tests/_chat_index_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1. Made-up task; nothing is sent and no process starts.
"""

import json
import subprocess  # noqa: TID251  # wraps Popen to prove nothing starts
import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, sys.argv[1])
try:
    import tkinter as tk

    root = tk.Tk()
    root.withdraw()
except Exception:
    raise SystemExit(77)

from chat_context.retriever import HEAD  # noqa: E402
from chat_window import ChatWindow  # noqa: E402
from cli_avatars.app import ctx_preview, orch_settings  # noqa: E402
from cli_avatars.app.chat_clis import copy_text  # noqa: E402
from cli_avatars.app.room_pane import RoomPane  # noqa: E402
from registry import task_chats  # noqa: E402
from registry.facade import Registry  # noqa: E402
from topics import set_topic  # noqa: E402

work = Path(sys.argv[2])
data = work / "data"
data.mkdir()
config_path = work / "config.json"
config_path.write_text("{}", encoding="utf-8")


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


popen_calls = []
subprocess.Popen = lambda *a, **k: popen_calls.append(a) or (_ for _ in ()).throw(AssertionError("Popen"))
set_topic(data, "faro-norte", title="Faro norte", project="faro-demo", status="open")
reg = Registry(data)
card = reg.task_create("faro-demo", "Encender el faro", body="Cambiar la mecha antes de la tormenta.",
                       topic="faro-norte")
reg.task_note(card["id"], "Pedimos mecha de algodón trenzado al almacén del puerto.")
other = reg.task_create("faro-demo", "Pintar la barca", body="Barniz marino azul, dos capas.", topic="faro-norte")
reg.task_note(other["id"], "El barniz tarda un día en secar.")
room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]

config: dict = {}
app = SimpleNamespace(config=config, _config_path=config_path)
window = ChatWindow(root, directory=data, agents=[], config=lambda: app.config, offscreen=True, room_pane=RoomPane)
app._chat_window = window
window.open(topic_id=room)
pane = window._room
for _ in range(3):
    window.refresh(force=True)
    root.update()
check("preview_hidden_while_off", pane._preview_btn.winfo_manager() == "")
pane.copy_context()
check("copy_context_off_is_dev", root.clipboard_get() == copy_text(data, room))

tab = tk.Frame(root)
rows = orch_settings.index_row(app, tab)
check("flag_off_by_default", rows["index_var"].get() is False)
rows["index_box"].invoke()
root.update()
saved = json.loads(config_path.read_text(encoding="utf-8"))
check("flag_saved", saved.get("chat", {}).get("index") is True and app.config["chat"]["index"] is True, saved)
check("preview_shown_while_on", pane._preview_btn.winfo_manager() == "pack")

window._entry.insert(0, "¿llegó la mecha de algodón?")
pane.copy_context()
copied = root.clipboard_get()
check("copy_context_uses_retriever", copied.startswith(HEAD) and "almacén del puerto" in copied, copied[:200])
check("irrelevant_left_out", "Barniz" not in copied and "barniz" not in copied, copied)
check("no_absolute_path", str(work) not in copied and work.as_posix() not in copied)

win = ctx_preview.show(pane)
root.update()
check("preview_opens", win is not None and win.found["text"] == copied)
win.text.insert("end", "typed")
check("preview_read_only", win.text.get("1.0", "end-1c") == copied and str(win.text.cget("state")) == "disabled")

rows["index_box"].invoke()
root.update()
check("preview_hidden_again", pane._preview_btn.winfo_manager() == "")
check("nothing_started", popen_calls == [], popen_calls)
root.destroy()
