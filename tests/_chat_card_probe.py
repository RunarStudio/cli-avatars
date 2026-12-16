"""Child process for ``test_chat_card``: the dark task card, its chip menu, a board card's first attachment and the
dark sheet in the Tasks tab, flag off and on. Exit 77 without Tk.

    python tests/_chat_card_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1. Drives a fake Claude on a made-up board; no real CLI,
network or key.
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

import context_packs  # noqa: E402
from chat_window import ChatWindow  # noqa: E402
from cli_avatars.app.bubble_pane import BubblePane  # noqa: E402
from cli_avatars.app.tasks_card import PARCH  # noqa: E402
from cli_avatars.app.tasks_panel import TasksPanel  # noqa: E402
from cli_avatars.model.room import save_binary_pin  # noqa: E402
from cli_avatars.runner import cli_runner  # noqa: E402
from events import close_logging  # noqa: E402
from registry import facade, task_chats  # noqa: E402
from room_chat_fake import install  # noqa: E402
from topics import set_topic  # noqa: E402

work = Path(sys.argv[2])
data, project, desk = work / "data", work / "faro-repo", work / "escritorio"
for folder in (data, project, desk):
    folder.mkdir(parents=True)
facade.use_vault(None)
ON = {"chat": {"bubbles": True, "index": True}}
app = SimpleNamespace(config={}, _config_path=None)
PIN = "Usamos queroseno, nunca aceite de ballena"


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def settle(until=lambda: False, seconds: float = 0.4) -> None:
    deadline = time.time() + seconds
    while not until() and time.time() < deadline:
        root.update()
        time.sleep(0.005)


def turns() -> list[dict]:
    log = project / "fake-turns.jsonl"
    return [json.loads(x) for x in log.read_text(encoding="utf-8").splitlines()] if log.exists() else []


def flag(config: dict) -> None:
    app.config = dict(config)
    pane.refresh_flag()
    window.refresh(force=True)
    settle()


script = install(work)
pin = cli_runner.confirm_binary(cli_runner.resolve_binary("claude", finder=lambda _name: str(script)))
save_binary_pin(data, "claude", pin.path, pin.size, pin.mtime_ns, pin.shim)
set_topic(data, "faro-norte", title="Faro norte", project="faro", status="open")
reg = facade.Registry(data)
card = reg.task_create("faro", "Encender el faro", body="Cambiar la mecha antes de la tormenta.", topic="faro-norte")
reg.task_move(card["id"], "doing")
context_packs.pin(data, card["id"], "decisions", PIN)
host = tk.Frame(root, bg="#0d0d1a")
host.pack(fill="both", expand=True)
window = ChatWindow(root, directory=data, agents=[], config=lambda: app.config, room_pane=BubblePane, container=host)
window.open(topic_id="faro-norte")
pane = window._room
pane._ask_folder = lambda: str(project)
pane.pick_target("claude")
pane.pick_folder()
room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
task_chats.apply(reg, room, card["id"], "summary", "done: lente limpia | now: la mecha | next: probar de noche")
window.open(topic_id=room)
for _ in range(3):
    window.refresh(force=True)
    root.update()
settle()
center, composer = pane.card.center, pane.card.composer
rows = [window._to_btn.master, pane._stop_btn.master, next(iter(pane.chips.values())).master]
order = composer.pack_slaves()

check("flag_off_no_card", not pane.card.on and pane.card.canvas is None)
check("flag_off_rows_shown", all(r.winfo_ismapped() for r in rows))
check("flag_off_dev_colours", center.cget("bg") == "#0d0d1a")
check("flag_off_pack_satchel", getattr(pane, "_pack_icon", None) is not None and pane._pack_icon.winfo_ismapped())
check("flag_off_pack_in_transcript", context_packs.HEAD in pane._term.get("1.0", "end"))

flag(ON)
card_ui = pane.card
check("flag_on_card", card_ui.on and card_ui.canvas is not None and card_ui.canvas.winfo_ismapped())
check("rows_folded", not any(r.winfo_ismapped() for r in rows))
check("dungeon_colours", center.cget("bg") == "#18141d", center.cget("bg"))
check("chip_drawn", bool(card_ui.canvas.find_withtag("chip")))
check("title_in_head", card_ui.head and card_ui.head["title"] == "Encender el faro" and card_ui.head["state"] == "doing")
check("where_we_are_in_plate", not pane._pin_box.winfo_ismapped())
check("no_satchel", getattr(pane, "_pack_icon", None) is None or not pane._pack_icon.winfo_ismapped())
texts = [pane._view.text_of(i) for i in pane._view._messages]
check("no_pack_no_task_block", not any(context_packs.HEAD in t or "[cli-avatars task context" in t for t in texts))
menu = card_ui.open_menu()
labels = [menu.entrycget(i, "label") for i in range(menu.index("end") + 1) if menu.type(i) == "command"]
check("menu_holds_the_rows", any("Claude" in x for x in labels) and "New session" in labels and "Stop" in labels
      and "Copy context" in labels and any(x.startswith("Mode: ") for x in labels), labels)
stop = next(i for i in range(menu.index("end") + 1) if menu.type(i) == "command"
            and menu.entrycget(i, "label") == "Stop")
check("menu_states_follow_buttons",
      str(menu.entrycget(stop, "state")) == str(pane._stop_btn.cget("state")) == "disabled")
menu.destroy()
check("no_cli_started", turns() == [])

att = pane.attach
place = att.where()
check("board_card_has_a_room", place is not None and place.name == f"card-{card['id'][:8]}")
check("no_folder_before_attach", not place.exists() and not (data / "card_rooms").exists())
settle(lambda: att.panel.winfo_ismapped(), 2)
check("room_panel_beside", att.panel.winfo_ismapped())
good = desk / "inventario.md"
good.write_text("Tres latas de queroseno y una mecha de algodón.\n", encoding="utf-8")
att.pick_files = lambda: [str(good)]
att.pick()
settle()
check("folder_made_on_first_attach", sorted(p.name for p in place.iterdir()) == ["TASK.md", "chat.md", "resources",
                                                                                   "tools.md"])
check("attached_into_resources", (place / "resources" / "inventario.md").read_bytes() == good.read_bytes())
check("panel_lists_the_card_room", "TASK.md" in att.panel.rows and "resources/inventario.md" in att.panel.rows,
      att.panel.rows)

root.geometry("400x760")
settle(lambda: att.files_btn.winfo_manager() == "pack", 3)
menu = card_ui.open_menu()
files = [i for i in range(menu.index("end") + 1) if menu.type(i) == "command" and menu.entrycget(i, "label") == "Files"]
check("narrow_files_in_menu", len(files) == 1, files)
if files:
    menu.invoke(files[0])
root.update()
check("narrow_files_open_from_menu", att.panel.winfo_ismapped() and att.panel.winfo_manager() == "place")
menu.destroy()
att.toggle()
root.geometry("1366x760")
settle(lambda: att.panel.winfo_manager() == "pack", 3)

box = window._entry
box.insert(0, "¿queroseno o aceite?")
box.text.focus_force()
root.update()
box.text.event_generate("<KeyPress-Return>", when="now")
settle(lambda: turns() and not pane._runs, 20)
stdin = turns()[0]["stdin"] if turns() else ""
check("enter_sends_once", len(turns()) == 1, len(turns()))
check("pinned_note_rides", PIN in stdin and context_packs.HEAD not in stdin, stdin[:500])
check("attachment_rides", "latas de queroseno" in stdin)
using = pane._using.get(room) or {}
check("detail_names_pinned_note", any(i["source"] == "pinned note · decisions" for i in using.get("items", [])),
      using.get("items"))

pane.pick_target("inbox")
settle()
check("inbox_leaves_card", not pane.card.on and all(r.winfo_ismapped() for r in rows))
keyed = [*rows, window._entry.master]
check("rows_back_in_order", [w for w in composer.pack_slaves() if w in keyed] == [w for w in order if w in keyed],
      ([str(w) for w in composer.pack_slaves()], [str(w) for w in order]))
pane.pick_target("claude")
settle()
check("claude_back_to_card", pane.card.on)
flag({})
check("flag_off_again_dev", not pane.card.on and center.cget("bg") == "#0d0d1a"
      and all(r.winfo_ismapped() for r in rows))

top = tk.Toplevel(root)
top.geometry("1366x760+0+0")
panel = TasksPanel(top, lambda: data, lambda: "faro-norte", config=lambda: app.config)
panel.refresh(force=True)
panel.open_card(card["id"])
settle()
check("sheet_off_parchment", panel.card_panel.view.cget("bg") == PARCH and panel.card_panel.pack is not None)
app.config = dict(ON)
panel.open_card(card["id"])
settle()
check("sheet_on_dark", panel.card_panel.view.cget("bg") == "#1d1822", panel.card_panel.view.cget("bg"))
check("sheet_on_no_pack", panel.card_panel.pack is None)
app.config = {}
panel.refresh(force=True)
settle()
check("sheet_back_to_parchment", panel.card_panel.view.cget("bg") == PARCH)
check("still_no_cli_from_ui", len(turns()) == 1)

cli_runner.stop_all()
close_logging(data)
root.destroy()
print("done")
