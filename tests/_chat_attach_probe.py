"""Child process for ``test_chat_attach``: Attach, the card, the room panel, the ``@`` list. Exit 77 without Tk.

    python tests/_chat_attach_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1. Drives a fake Claude in a made-up vault; no real CLI,
network or key. The Windows drop is called as its handler would be (the ctypes side is not run here).
"""

import json
import sys
import time
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, sys.argv[1])
sys.path.insert(0, str(Path(sys.argv[1]) / "tests"))
try:
    import tkinter as tk

    root = tk.Tk()
    root.geometry("1366x760+0+0")
except Exception:
    raise SystemExit(77)

from chat_context import attach, rooms  # noqa: E402
from chat_window import ChatWindow  # noqa: E402
from cli_avatars.app.bubble_pane import BubblePane, store_for  # noqa: E402
from cli_avatars.model.room import save_binary_pin  # noqa: E402
from cli_avatars.runner import cli_runner  # noqa: E402
from events import close_logging  # noqa: E402
from registry import facade, task_chats  # noqa: E402
from room_chat_fake import install  # noqa: E402
from topics import set_topic  # noqa: E402

work = Path(sys.argv[2])
data, project, vault, desk = work / "data", work / "faro-repo", work / "vault", work / "escritorio"
for folder in (data, project, vault, desk):
    folder.mkdir(parents=True)
facade.use_vault(vault)
OFF = {"vault": {"root": str(vault)}}
ON = {"chat": {"bubbles": True, "index": True, "attach_max_mb": 1}, "vault": {"root": str(vault)}}
app = SimpleNamespace(config=dict(OFF), _config_path=None)


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def settle(until, seconds: float = 20.0) -> None:
    deadline = time.time() + seconds
    while not until() and time.time() < deadline:
        root.update()
        time.sleep(0.005)


def turns() -> list[dict]:
    log = project / "fake-turns.jsonl"
    return [json.loads(x) for x in log.read_text(encoding="utf-8").splitlines()] if log.exists() else []


def typed(text: str) -> None:
    box.text.focus_force()
    box.text.insert("insert", text)
    box.text.event_generate("<KeyRelease-o>", when="now")
    root.update()


def key(keysym: str) -> None:
    box.text.focus_force()
    root.update()
    box.text.event_generate(f"<KeyPress-{keysym}>", when="now")
    root.update()


script = install(work)
pin = cli_runner.confirm_binary(cli_runner.resolve_binary("claude", finder=lambda _name: str(script)))
save_binary_pin(data, "claude", pin.path, pin.size, pin.mtime_ns, pin.shim)
set_topic(data, "faro-norte", title="Faro norte", project="faro-demo", status="open")
reg = facade.Registry(data)
card = reg.task_create("faro-demo", "Encender el faro", body="Cambiar la mecha antes de la tormenta.",
                       topic="faro-norte")
window = ChatWindow(root, directory=data, agents=[], config=lambda: app.config, room_pane=BubblePane)
window.open(topic_id="faro-norte")
pane = window._room
pane._ask_folder = lambda: str(project)
pane.pick_target("claude")
pane.pick_folder()
room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
window.open(topic_id=room)
for _ in range(3):
    window.refresh(force=True)
    root.update()
box, att = window._entry, pane.attach
window.win.geometry("1366x760+0+0")
good = desk / "inventario.md"
good.write_text("Tres latas de aceite de ballena y una mecha de algodón.\n", encoding="utf-8")
bad = desk / "arranque.exe"
bad.write_bytes(b"MZ\x90\x00")
big = desk / "bitacora.txt"
big.write_bytes(b"x" * (1024 * 1024 + 10))
asked = []
att.pick_files = lambda: asked.append(1) or [str(good), str(bad), str(big)]

check("flag_off_no_attach_button", not att.button.winfo_ismapped())
check("flag_off_no_room_panel", not att.panel.winfo_ismapped() and not att.files_btn.winfo_ismapped())
typed("@inv")
check("flag_off_no_at_list", not att.mentions.opened())
box.delete(0, "end")
check("flag_off_attach_is_a_no_op", att.attach_files([str(good)]) == [] and att.dropped([str(good)], 10, 10) is False)
check("flag_off_no_room_folder_made", not list(vault.rglob("resources")))

app.config = dict(ON)
pane.refresh_flag()
settle(lambda: att.panel.winfo_ismapped(), 3)
check("flag_on_attach_button", att.button.winfo_ismapped())
check("wide_room_panel_beside_the_chat", att.panel.winfo_ismapped() and att.panel.winfo_manager() == "pack",
      (att.center.winfo_width(), att.panel.winfo_manager(), att.where()))
check("panel_lists_the_room", "resources/" in att.panel.rows, att.panel.rows)

att.pick()
settle(lambda: False, 0.3)
folder = rooms.folder(data, app.config, room)[1]
check("picker_asked_once", asked == [1])
check("good_file_in_resources", (folder / "resources" / "inventario.md").read_bytes() == good.read_bytes())
check("exe_and_big_rejected", sorted(p.name for p in (folder / "resources").iterdir()) == ["inventario.md"])
cards = [m for m in pane._view._messages.values() if m.get("role") == "attach"]
check("card_drawn", len(cards) == 1 and cards[0]["name"] == "inventario.md")
notes = [pane._view.text_of(i) for i, m in pane._view._messages.items() if m.get("role") == "app"]
check("rejections_said", any("arranque.exe" in n for n in notes) and any("bitacora.txt" in n and "big" in n
                                                                           for n in notes), notes)
check("panel_marks_new", "resources/inventario.md" in att.panel.rows
      and "resources/inventario.md" in att.panel.state[1])
stats = att.panel.state[2]
check("panel_index_stats", stats is not None and stats["docs"] >= 1, stats)
stored = [e.text for e in store_for(data, app.config, room).read()]
check("chat_keeps_the_card_line", attach.note(attach.Attached("inventario.md", "resources/inventario.md",
                                                               good.stat().st_size, "", True)) in stored, stored)
check("no_local_path_in_chat", not any(str(work) in t for t in stored))

pane._reload()
settle(lambda: not pane._view.pending(), 3)
check("card_back_after_reload", any(m.get("role") == "attach" for m in pane._view._messages.values()))

typed("@inv")
check("at_list_opens", att.mentions.opened() and att.mentions.items == ["resources/inventario.md"],
      att.mentions.items)
key("Return")
check("enter_picks_not_sends", box.get() == "@resources/inventario.md " and turns() == [], box.get())
check("at_list_closed_after_pick", not att.mentions.opened())
typed("@../")
check("at_list_never_lists_outside", not att.mentions.opened())
box.delete(0, "end")
typed("@")
check("at_lists_only_room_paths", att.mentions.items and all(not p.startswith(("/", ".")) and ".." not in p
                                                             for p in att.mentions.items), att.mentions.items)
key("Escape")
check("escape_closes", not att.mentions.opened())
box.delete(0, "end")

box.insert(0, "hola")
key("Return")
settle(lambda: turns() and not pane._runs)
check("enter_sends_one_run", len(turns()) == 1, len(turns()))
check("fresh_attachment_rides_the_send", "aceite de ballena" in turns()[0]["stdin"], turns()[0]["stdin"][:600])
check("fresh_list_cleared", not att.fresh.get(room))

dropped = desk / "plano.png"
dropped.write_bytes(b"\x89PNG\r\n\x1a\n" + b"\0" * 64)
c = att.center
check("drop_outside_the_chat_ignored", att.dropped([str(dropped)], c.winfo_rootx() - 50, c.winfo_rooty()) is False)
check("drop_on_the_chat_taken", att.dropped([str(dropped)], c.winfo_rootx() + 40, c.winfo_rooty() + 40) is True)
settle(lambda: (folder / "resources" / "plano.png").exists(), 3)
check("dropped_file_copied", (folder / "resources" / "plano.png").exists())

window.win.geometry("1000x760")
shown = lambda: att.files_btn.winfo_ismapped() or (pane.card.on and att.files_btn in pane.card.buttons())  # noqa: E731
settle(shown, 3)
check("narrow_files_button", shown() and not att.panel.winfo_ismapped())
att.files_btn.invoke()
root.update()
check("narrow_panel_opens_over_the_chat", att.panel.winfo_ismapped() and att.panel.winfo_manager() == "place")
att.files_btn.invoke()
root.update()
check("narrow_panel_closes", not att.panel.winfo_ismapped())

app.config = dict(OFF)
pane.refresh_flag()
root.update()
check("flag_off_again_all_hidden", not att.button.winfo_ismapped() and not att.panel.winfo_ismapped()
      and not att.files_btn.winfo_ismapped())
cli_runner.stop_all()
close_logging(data)
facade.use_vault(None)
root.destroy()
print("done")
