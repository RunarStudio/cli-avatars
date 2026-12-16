"""Child process for ``test_chat_digest``: resumed Claude, Grok and Cursor sessions get only the delta. Exit 77 without Tk.

    python tests/_chat_digest_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1. A stub CLI only: no real CLI, network or key.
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

from chat_ctx_fake import install  # noqa: E402
from chat_window import ChatWindow  # noqa: E402
from cli_avatars.app import cues, task_sessions  # noqa: E402
from cli_avatars.app.bubble_pane import BubblePane  # noqa: E402
from cli_avatars.model.room import save_binary_pin, set_working_dir  # noqa: E402
from cli_avatars.runner import cli_runner  # noqa: E402
from events import close_logging  # noqa: E402
from registry import task_chats  # noqa: E402
from registry.facade import Registry  # noqa: E402
from topics import set_topic  # noqa: E402

work = Path(sys.argv[2])
data, project = work / "data", work / "faro-repo"
project.mkdir(parents=True)
data.mkdir()
NOTE = "Pedimos mecha de algodón trenzado al almacén del puerto."
DIGEST = "TASK digest: mecha pedida al puerto; falta probar la lente antes de la tormenta"


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def turns() -> list[dict]:
    path = project / "fake-turns.jsonl"
    return [json.loads(x) for x in path.read_text(encoding="utf-8").splitlines()] if path.exists() else []


cues.play = lambda _app, _name: None
script = install(work)
(project / "fake-replies.json").write_text(json.dumps(
    ["Hecho.\n" + DIGEST, "```\nTASK digest: falso dentro de un bloque\n```\nSigo.", "", "", "", "", "", "", "",
     "", ""]), encoding="utf-8")
for cli in ("claude", "grok", "cursor"):
    pin = cli_runner.confirm_binary(cli_runner.resolve_binary(cli, finder=lambda _n: str(script), templated=True))
    save_binary_pin(data, cli, pin.path, pin.size, pin.mtime_ns, pin.shim)
set_topic(data, "faro-norte", title="Faro norte", project="faro-demo", status="open")
set_working_dir(data, "faro-norte", project, check=cli_runner.validate_working_dir)
reg = Registry(data)
card = reg.task_create("faro-demo", "Encender el faro", body="Cambiar la mecha antes de la tormenta.",
                       topic="faro-norte")
reg.task_note(card["id"], NOTE)
room = task_chats.start_chat(reg, card["id"], "claude")[1]["room"]
# Grok names a fresh session itself (``-s``) but this stub reports an id of its own, as a CLI may.
config = {"chat": {"index": True, "bubbles": True, "clis": {"grok": {
    "argv": ["--headless", "--json"], "resume": ["--session", "{session}"], "new": ["-s", "{session}"]}}}}

window = ChatWindow(root, directory=data, agents=[], config=lambda: config, room_pane=BubblePane)
window.open(topic_id=room)
pane = window._room
for _ in range(3):
    window.refresh(force=True)
    root.update()


def send(cli: str, text: str) -> dict:
    pane.pick_target(cli)
    root.update()
    before = len(turns())
    window._entry.insert(0, text)
    window._on_enter(SimpleNamespace())
    deadline = time.time() + 20
    while (pane._runs or len(turns()) == before) and time.time() < deadline:
        root.update()
        time.sleep(0.01)
    root.update()
    check(f"{cli}_turn_{len(turns())}_ran", len(turns()) == before + 1)
    return turns()[-1]


first = send("claude", "¿llegó la mecha de algodón?")
check("claude_fresh_gets_the_note", NOTE[:20] in first["stdin"], first["stdin"][:300])
check("digest_rule_asked", "TASK digest:" in first["stdin"], first["stdin"][-400:])
again = send("claude", "¿y la mecha de algodón?")
check("claude_resumed", "--resume" in again["argv"], again["argv"])
check("claude_resumed_only_the_delta", NOTE[:20] not in again["stdin"], again["stdin"][:400])
check("digest_always_in", "mecha pedida al puerto" in again["stdin"], again["stdin"][:400])
detail = pane._using_line.event
check("using_detail_shows_digest", any(i["source"] == "thread digest" and "mecha pedida" in i.get("text", "")
                                       for i in detail["items"]), detail["items"][:2])
third = send("claude", "¿algo más de la mecha?")
check("code_block_digest_ignored", "falso dentro" not in third["stdin"] and "mecha pedida" in third["stdin"],
      third["stdin"][:400])

for cli in ("grok", "cursor"):
    fresh = send(cli, "¿llegó la mecha de algodón?")
    check(f"{cli}_fresh_gets_the_note", NOTE[:20] in fresh["stdin"])
    resumed = send(cli, "¿y la mecha de algodón?")
    check(f"{cli}_resumed", task_sessions.session(data, room, cli) is not None, resumed["argv"])
    check(f"{cli}_turn_2_only_the_delta", NOTE[:20] not in resumed["stdin"], resumed["stdin"][:400])

reg.task_note(card["id"], "La lente nueva llega con la mecha de algodón el martes.")
changed = send("cursor", "¿cuándo llega la mecha de algodón?")
check("changed_notes_resent", "martes" in changed["stdin"], changed["stdin"][:400])

pane.pick_target("grok")
pane.new_session()
restart = send("grok", "¿llegó la mecha de algodón?")
check("new_session_full_context", NOTE[:20] in restart["stdin"], restart["stdin"][:400])

line = pane._using_line
line.toggle()
root.update()
check("detail_opens", line.opened)
cli_runner.stop_all()
close_logging(data)
root.destroy()
print("done")
