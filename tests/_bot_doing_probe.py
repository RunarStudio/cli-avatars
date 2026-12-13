"""Child process for ``test_bot_doing``: the real Dungeon floor and status bar off-screen on made-up bots.
Exit 77 without a display.

    python tests/_bot_doing_probe.py <repo root> <data dir>

Prints ``ok <check>`` per check; any failed check exits 1.
"""

import shutil
import sys
import time
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _noflicker_probe as nf  # noqa: E402  # exits 77 without a display

from cli_avatars.app import cues, inside_roster, room_title  # noqa: E402
from cli_avatars.app.hud_window import HudWindow  # noqa: E402
from cli_avatars.model import doing  # noqa: E402
from cli_avatars.sprites.registry import REGISTRY, load_sprites  # noqa: E402

check, shot = nf.check, nf.shot
BOTS = {"b1wren00": ("Wren", "busy", "Inbox triage", 30), "b2quill0": ("Quill", "thinking", "Sort the made-up board", 60),
        "b3mira00": ("Mira", "idle", "", 100), "b4tess00": ("Tess", "idle", "", 3 * 3600 + 100)}


def stage_bots():
    shot.AGENTS = tuple((aid, row[0], 0) for aid, row in BOTS.items())
    stage = shot.Stage()
    now = time.time()
    doing._now = lambda: now  # the plate clock stands still until the probe moves it
    for aid, (_name, status, task, ago) in BOTS.items():
        info = stage.agents[aid]
        info.status, info.source, info.last_seen = status, "bot", now - ago
        info.task_title = task
        stage.host._inside[aid].agent = info
    return stage


def clear(a, b) -> bool:
    return a[2] < b[0] or b[2] < a[0] or a[3] < b[1] or b[3] < a[1]


def main() -> None:
    cues.play = lambda _app, _name: None
    inside_roster.Hall.paint_user = lambda *_a: None
    load_sprites(REGISTRY)
    stage = stage_bots()
    stage.tick(1.0)
    inside = stage.host._inside
    check("working plate is name then task", inside["b1wren00"].plate_text() == "Wren\nInbox triage"
          and inside["b2quill0"].plate_text() == "Quill\nSort the made-up board", inside["b2quill0"].plate_text())
    check("idle plate is idle and its age", inside["b3mira00"].plate_text() == "Mira\nidle · 1m"
          and inside["b4tess00"].plate_text() == "Tess\nidle · 3h", inside["b4tess00"].plate_text())

    hud = HudWindow(stage.host)

    def refresh():
        hud.refresh(SimpleNamespace(agents=dict(stage.agents)))

    refresh()
    label = stage.host._hud_work_lbl
    check("hud counts working and idle", label.cget("text").strip() == "working 2 · idle 2", label.cget("text"))

    boxes = {aid: (b[0], b[1], b[0] + b[2], b[1] + b[3]) for aid, b in
             ((aid, av._label_box) for aid, av in inside.items()) if b}
    bars = room_title.boxes(stage.book, stage.scene)
    names = sorted(boxes)
    apart = len(boxes) == 4 and all(clear(boxes[a], boxes[b]) for i, a in enumerate(names) for b in names[i + 1:])
    off = all(clear(box, bar) for box in boxes.values() for bar in bars)
    check("plates keep apart and off the titles", apart and off, f"{boxes} {bars}")

    writes = []
    real = label.configure

    def counted(*a, **k):
        if k or a:
            writes.append(k)
        return real(*a, **k)

    label.configure = label.config = counted
    count = nf.Counter(stage.scene)
    now = nf.frames(stage, 20, time.time())
    count.on = True
    for _ in range(50):
        now = nf.frames(stage, 1, now)
        refresh()
    count.on = False
    noop = sum(count.noop.values()) + sum(count.made.values())
    check("no no-op write over 50 idle frames", noop == 0, f"{count.noop.most_common(8)} {count.made.most_common(8)}")
    labels = {av.lbl_id for av in inside.values() if av.lbl_id}
    rewrites = sum(n for item, n in count.text.items() if item in labels)
    check("the hud label is written only on change", writes == [] and rewrites == 0, f"{writes} {rewrites}")

    later = doing._now() + 60
    doing._now = lambda: later
    count.reset()
    count.on = True
    nf.frames(stage, 5, now)
    count.on = False
    mira = inside["b3mira00"]
    tess = inside["b4tess00"]
    check("the age ticks the plate once", mira.plate_text() == "Mira\nidle · 2m" and tess.plate_text() == "Tess\nidle · 3h"
          and 1 <= count.text.get(mira.lbl_id, 0) <= 2 and count.text.get(tess.lbl_id, 0) == 0, str(count.text))
    stage.root.destroy()


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(shot._TMP, ignore_errors=True)
