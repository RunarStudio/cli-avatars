"""Child process for ``test_chat_bubbles``: the task chat's bubbles behind ``chat.bubbles``. Exit 77 without Tk.

    python tests/_chat_bubbles_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1. Drives a fake Claude; no real CLI, network or key.
"""

import json
import re
import sys
import time
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, sys.argv[1])
sys.path.insert(0, str(Path(sys.argv[1]) / "tests"))
try:
    import tkinter as tk

    root = tk.Tk()
    root.geometry("900x700+0+0")
except Exception:
    raise SystemExit(77)

from chat_context.store import ChatStore, Entry  # noqa: E402
from chat_window import ChatWindow  # noqa: E402
from cli_avatars.app import orch_settings  # noqa: E402
from cli_avatars.app.bubble_pane import BubblePane  # noqa: E402
from cli_avatars.app.chat_clis import COLORS  # noqa: E402
from cli_avatars.model.room import save_binary_pin  # noqa: E402
from cli_avatars.runner import cli_runner  # noqa: E402
from events import close_logging  # noqa: E402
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


script = install(work)
pin = cli_runner.confirm_binary(cli_runner.resolve_binary("claude", finder=lambda _name: str(script)))
save_binary_pin(data, "claude", pin.path, pin.size, pin.mtime_ns, pin.shim)
set_topic(data, "faro", title="Faro del cabo", project="faro-demo", status="open")
store = ChatStore.channel(data, "faro")
for n in range(500):
    who = ("You", "owner", "claude") if n % 2 == 0 else (("Grok", "cli", "grok") if n % 10 == 3 else
                                                       ("Claude", "cli", "claude"))
    store.append(Entry(who=who[0], role=who[1], cli=who[2], text=f"mensaje {n}: " + "la mecha arde. " * (n % 7)))

window = ChatWindow(root, directory=data, agents=[], config=lambda: app.config, room_pane=BubblePane)
window.open(topic_id="faro")
pane = window._room
pane._ask_folder = lambda: str(project)
pane.pick_target("claude")
pane.pick_folder()
root.update()
check("flag_off_keeps_the_text_transcript", isinstance(pane._term, tk.Text) and pane._term is pane._text)
check("flag_off_shows_dev_lines", "mensaje 498" in pane._term.get("1.0", "end"))

gaps, last = [], [time.perf_counter()]


def beat() -> None:
    now = time.perf_counter()
    gaps.append((now - last[0]) * 1000)
    last[0] = now
    root.after(2, beat)


app.config = {"chat": {"bubbles": True}}
pane.refresh_flag()
view = pane._view
started = time.perf_counter()
root.after(2, beat)
settle(lambda: not view.pending() and not view._pumping)
check("newest_bubble_first", next(iter(view._spots)) == view._order[-1])
total = (time.perf_counter() - started) * 1000
check("flag_on_swaps_to_bubbles", pane._term is view and view.winfo_ismapped())
check("all_500_drawn", len(view._spots) == 500, len(view._spots))
gap = max(gaps[1:] or [0])
check("ui_thread_never_blocks_long", view.longest_ms < 60 and gap < 120, (view.longest_ms, gap))
print(f"ok longest_block {view.longest_ms:.1f} ms; heartbeat gap {gap:.1f} ms; 500 loaded in {total:.0f} ms")


def items(ident: str) -> list[int]:
    return list(view.canvas.find_withtag(ident))


def texts(ident: str) -> list[str]:
    c = view.canvas
    return [c.itemcget(i, "text") for i in items(ident) if c.type(i) == "text"]


def bubble(role: str, cli: str = "") -> str:
    return next(i for i in reversed(view._order) if view._messages[i]["role"] == role
                and view._messages[i]["cli"] == cli)


def name_fill(ident: str) -> str:
    c = view.canvas
    return next(c.itemcget(i, "fill") for i in items(ident) if c.type(i) == "text"
                and c.itemcget(i, "text") == view._messages[ident]["who"])


claude, grok, mine = bubble("cli", "claude"), bubble("cli", "grok"), bubble("owner")
check("colour_per_cli", name_fill(claude) == COLORS["claude"] and name_fill(grok) == COLORS["grok"],
      (name_fill(claude), name_fill(grok)))
check("time_on_each", all(any(re.fullmatch(r"\d{2}:\d{2}", t) for t in texts(i)) for i in (claude, grok, mine)))
width = view.canvas.winfo_width()
check("owner_right_cli_left", view.canvas.bbox(mine)[2] > width - 30 and view.canvas.bbox(claude)[0] < 30,
      (view.canvas.bbox(mine), view.canvas.bbox(claude), width))
view.scroll("moveto", 0.3)
root.update()
before = view.canvas.canvasy(0)
view.apply(pane._vm.note("una línea nueva"))
root.update()
check("reader_scrolled_up_stays_put", view.canvas.canvasy(0) == before and not view._follow)
check("text_transcript_untouched", "Enciende" not in pane._text.get("1.0", "end"))

(project / "fake-delay.txt").write_text("0.5", encoding="utf-8")
(project / "fake-replies.json").write_text(json.dumps(["\n\n".join(f"Paso {n}: revisar la lente." for n in range(12))]),
                                           encoding="utf-8")
window._entry.insert(0, "Enciende el faro")
window._on_enter(SimpleNamespace())
settle(lambda: pane._vm.streaming("claude") and any(
    p["kind"] == "speech" for p in view._messages[pane._vm.streaming("claude")]["parts"]))
live = pane._vm.streaming("claude")
check("prompt_is_an_owner_bubble", view._messages[bubble("owner")]["parts"][0]["text"] == "Enciende el faro")
check("streaming_bubble_has_stop", live is not None and view.canvas.find_withtag(f"{live}-stop"), live)
check("streaming_says_writing", any(t.startswith("writing") for t in texts(live)))
view.scroll("moveto", 1.0)
root.update()
x0, y0, x1, y1 = view.canvas.bbox(f"{live}-stopbox")
x, y = (x0 + x1) // 2 - view.canvas.canvasx(0), (y0 + y1) // 2 - view.canvas.canvasy(0)
view.canvas.event_generate("<Motion>", x=x, y=y)
view.canvas.event_generate("<Button-1>", x=x, y=y)
view.canvas.event_generate("<ButtonRelease-1>", x=x, y=y)
settle(lambda: not pane._runs)
message = view._messages[live]
check("stop_ends_the_run_stopped", message.get("outcome") == "stopped" and not message.get("streaming"),
      {k: message.get(k) for k in ("outcome", "streaming")})
check("stopped_bubble_drops_stop", not view.canvas.find_withtag(f"{live}-stop") and "[stopped]" in texts(live),
      texts(live))
check("stop_cut_the_reply", sum(p["kind"] == "speech" for p in message["parts"]) < 12, len(message["parts"]))

app._chat_window = window
orch_settings.save_bubbles(app, False)
root.update()
check("flag_off_again_text", pane._term is pane._text and pane._text.winfo_ismapped())
cli_runner.stop_all()
close_logging(data)
root.destroy()
print("done")
