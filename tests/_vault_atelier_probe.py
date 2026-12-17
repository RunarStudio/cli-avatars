"""Child process for ``test_vault_atelier``: the whole Dungeon started on a fixture vault, then one Send to a fake
Claude. Exit 77 without Tk.

    python tests/_vault_atelier_probe.py <repo root> <work root> [brain]

With ``brain`` the vault sits inside a ``brain.root`` folder: Claude runs there, then the mode button gives acceptEdits.

Prints ``ok <check>`` per check; a failed check exits 1. No real CLI, network or key; HOME and the data folder are
temporary (set by the test).
"""

import json
import os
import socket
import subprocess  # noqa: TID251  # wraps Popen to count launches
import sys
import time
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, sys.argv[1])
sys.path.insert(0, str(Path(sys.argv[1]) / "tests"))
sys.path.insert(0, str(Path(sys.argv[1]) / "tools"))
try:
    import tkinter as tk

    tk.Tk().destroy()
except Exception:
    raise SystemExit(77)

with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
    probe.bind(("127.0.0.1", 0))
    os.environ["CLI_AVATARS_PORT"] = str(probe.getsockname()[1])

import make_vault  # noqa: E402
from cli_avatars.app import first_run, shell, tiers  # noqa: E402
from cli_avatars.app import main as app_main  # noqa: E402
from cli_avatars.app.session_rooms import model_for  # noqa: E402
from cli_avatars.model.room import load_room, save_binary_pin  # noqa: E402
from cli_avatars.runner import cli_runner  # noqa: E402
from room_chat_fake import install  # noqa: E402
from vault import chatlog, context  # noqa: E402

work = Path(sys.argv[2])
work.mkdir(parents=True)
data = Path(os.environ["CLI_AVATARS_DATA_DIR"])
data.mkdir(parents=True, exist_ok=True)
Path(os.environ["HOME"]).mkdir(parents=True, exist_ok=True)
BRAIN = sys.argv[3:] == ["brain"]
brain = work / "brain"
vault = brain / "Tablero" if BRAIN else work / "vault"
make_vault.make(vault, "small", 7)
folder = brain if BRAIN else vault
settings = {"vault": {"root": str(vault)}, "desktop": {"bootcheck": False}, "ui": {"mvp": False}}
if BRAIN:
    (brain / "Notas").mkdir()
    settings["brain"] = {"root": str(brain), "commands": True}
config = work / "config.json"
config.write_text(json.dumps(settings), encoding="utf-8")
shell.CONFIG_PATH = config
(data / "bots").mkdir()
(data / "bots" / "source.json").write_text(json.dumps({"kind": "folder", "folder": "status-local"}), encoding="utf-8")


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


popen_calls = []
real_popen = subprocess.Popen


def counting_popen(*args, **kwargs):
    popen_calls.append((args, kwargs))
    return real_popen(*args, **kwargs)


def argvs() -> list:
    return [kwargs.get("args", args[0] if args else None) for args, kwargs in popen_calls]


subprocess.Popen = counting_popen
script = install(work)
pin = cli_runner.confirm_binary(cli_runner.resolve_binary("claude", finder=lambda _name: str(script)))
save_binary_pin(data, "claude", pin.path, pin.size, pin.mtime_ns, pin.shim)
first_run.vault_start(data, config)
app = shell.OverlayApp()
app_main._open_atelier(app, data)
for _ in range(20):
    app.root.update()
    time.sleep(0.02)

rooms = model_for(app).layout(time.time())["rooms"]
check("floor_is_the_atelier_and_active_tasks", rooms[0]["name"] == "Atelier" and len(rooms) <= 15
      and all(r.get("kind") in ("task", "forge", "project") or r.get("corridor") for r in rooms[1:]), [r.get("name") for r in rooms])
check("dungeon_tab_shown", app.dungeon._center == "dungeon", app.dungeon._center)
check("chat_hidden_at_start", not app._chat_shown and not app.dungeon._right_open)
pane = app._chat_window._room
check("chat_on_the_atelier", pane.room_id == tiers.ATELIER, pane.room_id)
check("claude_picked", pane.cli_target() == "claude", pane.cli_target())
check("atelier_folder", Path(load_room(data, tiers.ATELIER).working_dir) == folder.resolve())
check("opening_starts_nothing", not popen_calls, argvs())

app._chat_window._entry.insert(0, "What is open this week?")
app._chat_window._on_enter(SimpleNamespace())
deadline = time.time() + 20
while time.time() < deadline and (pane._runs or len(popen_calls) == 0):
    app.root.update()
    time.sleep(0.02)
check("enter_starts_one_process", len(popen_calls) == 1, len(popen_calls))
args, kwargs = popen_calls[0]
argv = kwargs.get("args", args[0] if args else None)
check("argv_fixed_with_sonnet", kwargs.get("shell") is False and argv[1:] == [
    "-p", "--output-format", "stream-json", "--verbose", "--permission-mode", "plan", "--model", "sonnet",
    "--effort", "medium"], argv)
turn = json.loads((folder / "fake-turns.jsonl").read_text(encoding="utf-8").splitlines()[0])
stdin = turn["stdin"]
check("stdin_has_the_marked_vault_context", context.HEAD in stdin and "This vault" in stdin and "[doing]" in stdin)
check("prompt_last_on_stdin", stdin.endswith("What is open this week?"))
check("prompt_not_in_argv", all("open this week" not in part for part in argv))
journal = vault / "Journal" / (time.strftime("%Y-%m-%d") + ".md")
rows = chatlog.tail(journal, 5)
check("journal_keeps_prompt_and_reply", [r[1] for r in rows] == ["You", "Claude"]
      and rows[0][2] == "What is open this week?" and "Turn 1 reply" in rows[1][2], rows)
if BRAIN:
    check("stdin_maps_the_brain", "brain folders" in stdin and "Notas" in stdin and "Tablero" in stdin)
    pane.toggle_mode()
    check("mode_button_gives_accept_edits", load_room(data, tiers.ATELIER).permission_mode == "acceptEdits")
    app._chat_window._entry.insert(0, "Ordena mis notas")
    app._chat_window._on_enter(SimpleNamespace())
    deadline = time.time() + 20
    while time.time() < deadline and (pane._runs or len(popen_calls) < 2):
        app.root.update()
        time.sleep(0.02)
    argv = argvs()[-1] if len(popen_calls) == 2 else []
    check("second_send_runs_accept_edits", "--permission-mode" in argv
          and argv[argv.index("--permission-mode") + 1] == "acceptEdits", argv)
    check("plan_runs_no_command", "--allowedTools" not in argvs()[0], argvs()[0])
    check("accept_edits_runs_the_brain_commands", argv[-2:] == ["--allowedTools", "Bash(git:*),Bash(ls:*),Bash(rg:*)"],
          argv)
    shown = pane._term.get("1.0", "end")
    check("transcript_shows_the_command_and_its_tail", "$ git status --short" in shown
          and "\u21b3 ?? Notas/idea.md" in shown, shown[-600:])
    check("commands_run_in_the_brain", Path(popen_calls[-1][1].get("cwd")).resolve() == brain.resolve(),
          popen_calls[-1][1].get("cwd"))
cli_runner.stop_all()
app.root.destroy()
print("done")
