"""Child process for ``test_start_card_fit``: the start card on a small Dungeon keeps its ✕ and Close on screen.

    python tests/_start_card_fit_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1; 77 without Tk. PATH is an empty folder, so the Claude row
needs you and the card stays open. Made-up folders only.
"""

import sys
import time
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, sys.argv[1])
try:
    import tkinter as tk

    root = tk.Tk()
except Exception:
    raise SystemExit(77)

from bubbles import BubbleBoard  # noqa: E402
from cli_avatars.app import cues, start_card  # noqa: E402
from cli_avatars.app.bootcheck import _ProbeHost, start_bootcheck  # noqa: E402
from cli_avatars.app.dungeon_window import DungeonWindow  # noqa: E402

data = Path(sys.argv[2]) / "data"
data.mkdir(parents=True)
cues.play = lambda *_a: None


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


def pump(seconds: float, until=lambda: False) -> None:
    end = time.time() + seconds

    def poll():
        if until() or time.time() > end:
            root.quit()
            return
        root.after(20, poll)

    root.after(0, poll)
    root.mainloop()


def on_screen(widget) -> bool:
    top = widget.winfo_rooty() - root.winfo_rooty()
    return top >= 0 and top + widget.winfo_height() <= root.winfo_height()


def button(text: str):
    found, stack = [], [start_card.card(host).card.outer]
    while stack:
        widget = stack.pop()
        stack.extend(widget.winfo_children())
        if isinstance(widget, tk.Button) and widget.cget("text") == text:
            found.append(widget)
    return found[0]


host = _ProbeHost(root)
host.scanner = SimpleNamespace(bubbles=BubbleBoard())
host._chat_directory = lambda: data
host._show_chat = lambda **_k: None
host._status_parent = None
host.dungeon = DungeonWindow(host)
host.dungeon.build(offscreen=True)
root.deiconify()
root.geometry("900x640+0+0")
root.update()
host._status_parent = tk.Frame(root)
host._status_parent.pack(side="bottom", fill="x")
start_bootcheck(host)
card = start_card.card(host)
pump(20, lambda: card.boot_done and card.setup_done)
pump(0.5)
check("card_stays_when_setup_needs_you", card.card.alive(), card.status.cget("text"))
check("card_fits_the_dungeon", on_screen(card.card.outer), (card.card.outer.winfo_height(), root.winfo_height()))
check("title_close_on_screen", on_screen(button("✕")))
check("close_button_on_screen", on_screen(button("Close")))
root.geometry("1366x1000+0+0")
pump(0.6)
check("big_window_full_card", card.card.outer.winfo_height() == card.card.outer.winfo_reqheight(),
      (card.card.outer.winfo_height(), card.card.outer.winfo_reqheight()))
button("Close").invoke()
check("close_closes", not card.card.alive())
root.destroy()
print("done")
