"""Child process for ``test_chat_composer``: the multiline composer and the «using» line. Exit 77 without Tk.

    python tests/_chat_composer_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1. Drives a fake Claude; no real CLI, network or key.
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
    root.geometry("900x760+0+0")
except Exception:
    raise SystemExit(77)

import context_packs  # noqa: E402
from chat_context import rooms  # noqa: E402
from chat_context.retriever import HEAD  # noqa: E402
from chat_window import ChatWindow  # noqa: E402
from cli_avatars.app.bubble_pane import BubblePane  # noqa: E402
from cli_avatars.model.room import save_binary_pin  # noqa: E402
from cli_avatars.runner import cli_runner  # noqa: E402
from events import close_logging  # noqa: E402
from registry import task_chats  # noqa: E402
from registry.facade import Registry  # noqa: E402
from room_chat_fake import install  # noqa: E402
from topics import set_topic  # noqa: E402

work = Path(sys.argv[2])
data, project = work / "data", work / "faro-repo"
project.mkdir(parents=True)
data.mkdir()
app = SimpleNamespace(config={}, _config_path=None)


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


def key(widget, keysym: str, shift: bool = False) -> None:
    widget.focus_force()
    root.update()
    widget.event_generate(f"<KeyPress-{keysym}>", state=0x1 if shift else 0, when="now")
    root.update()


script = install(work)
pin = cli_runner.confirm_binary(cli_runner.resolve_binary("claude", finder=lambda _name: str(script)))
save_binary_pin(data, "claude", pin.path, pin.size, pin.mtime_ns, pin.shim)
set_topic(data, "faro-norte", title="Faro norte", project="faro-demo", status="open")
reg = Registry(data)
card = reg.task_create("faro-demo", "Encender el faro", body="Cambiar la mecha antes de la tormenta.",
                       topic="faro-norte")
reg.task_note(card["id"], "Pedimos mecha de algodón trenzado al almacén del puerto.")
other = reg.task_create("faro-demo", "Pintar la barca", body="Barniz marino azul, dos capas.", topic="faro-norte")
reg.task_note(other["id"], "El barniz tarda un día en secar.")

window = ChatWindow(root, directory=data, agents=[], config=lambda: app.config, room_pane=BubblePane)
app._chat_window = window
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
box = window._entry
check("flag_off_one_line_no_hint", int(box.text.cget("height")) == 1 and not box.hint.winfo_ismapped())
check("flag_off_no_using_line", not pane._using_line.winfo_ismapped())

app.config = {"chat": {"index": True, "bubbles": True}}
pane.refresh_flag()
root.update()
check("flag_on_multiline_with_hint", int(box.text.cget("height")) >= 2 and box.hint.winfo_ismapped()
      and "Shift+Enter" in box.hint.cget("text"))
check("placeholder_while_empty", box.placeholder.winfo_ismapped())

box.insert(0, "¿llegó la mecha")
key(box.text, "Return", shift=True)
box.text.insert("end", "de algodón?")
root.update()
settle(lambda: False, 0.3)
check("shift_enter_breaks_the_line", box.get() == "¿llegó la mecha\nde algodón?", repr(box.get()))
check("no_cli_without_enter", turns() == [] and not pane._runs, turns())
for letter in ("a", "space", "BackSpace", "Tab"):
    key(box.text, letter)
check("typing_starts_nothing", turns() == [] and not pane._runs)
box.delete(0, "end")
box.insert(0, "¿llegó la mecha\nde algodón?")

key(box.text, "Return")
settle(lambda: turns() and not pane._runs)
check("enter_starts_one_run", len(turns()) == 1, len(turns()))
stdin = turns()[0]["stdin"]
check("prompt_keeps_its_line_break", stdin.endswith("¿llegó la mecha\nde algodón?"), stdin[-80:])
check("stdin_has_the_retrieved_context", HEAD in stdin and "almacén del puerto" in stdin, stdin[:300])
check("irrelevant_task_left_out", "arniz" not in stdin)
check("no_manual_pack", context_packs.HEAD not in stdin)
check("task_update_rules_kept", "TASK summary" in stdin)
check("composer_cleared", box.get() == "")

line = pane._using_line
check("using_line_shown", line.winfo_ismapped() and line.event is not None)
labels = line.labels()
check("using_line_names_sources", labels.startswith("task card") and "notes" in labels, labels)
line.strip.event_generate("<Button-1>", x=40, y=10)
root.update()
check("click_opens_detail", line.opened and line.detail.winfo_ismapped())
cells = [w.cget("text") for w in line.detail.winfo_children()[1].winfo_children() if isinstance(w, tk.Label)]
check("detail_source_terms_size", "notes" in cells and any("mecha" in c for c in cells)
      and any(c.endswith(" ch") or c.endswith(" k") for c in cells), cells)
check("detail_is_read_only", not any(isinstance(w, (tk.Entry, tk.Text, tk.Button))
                                     for w in line.detail.winfo_children()[1].winfo_children()))
line.strip.event_generate("<Button-1>", x=40, y=10)
root.update()
check("click_closes_detail", not line.opened and not line.detail.winfo_ismapped())

sidecar = next((data / rooms.CACHE).glob("*.chat.ctx.jsonl"))
raw = sidecar.read_text(encoding="utf-8")
check("sidecar_written_ids_and_hashes", raw and all(set(json.loads(r)) == {"session", "id", "hash"}
                                                     for r in raw.splitlines()), raw)
check("sidecar_has_no_content", "almacén" not in raw and "algodón" not in raw and str(work) not in raw, raw)

box.insert(0, "¿llegó la mecha de algodón?")
send = next(w for w in box.master.winfo_children() if isinstance(w, tk.Button) and w.cget("text") == "Send")
send.invoke()
settle(lambda: len(turns()) == 2 and not pane._runs)
check("send_click_starts_one_run", len(turns()) == 2, len(turns()))
second = turns()[1]
check("resumed_session", "--resume" in second["argv"], second["argv"])
check("second_send_only_the_delta", HEAD in second["stdin"] and "almacén del puerto" not in second["stdin"],
      second["stdin"][:400])
check("using_line_says_already_sent", "already sent" in line.labels(), line.labels())

window.open(topic_id="faro-norte")
root.update()
check("other_room_hides_the_line", not line.winfo_ismapped())
window.open(topic_id=room)
root.update()
check("back_in_the_room_the_line_returns", line.winfo_ismapped())

app.config = {}
pane.refresh_flag()
root.update()
check("flag_off_again_one_line", int(box.text.cget("height")) == 1 and not box.hint.winfo_ismapped()
      and not line.winfo_ismapped())
cli_runner.stop_all()
close_logging(data)
root.destroy()
print("done")
