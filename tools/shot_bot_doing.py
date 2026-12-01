"""BOTDOING evidence: the real Dungeon window under Xvfb on made-up bots, two working on a task and two idle.

No CLI starts, no git runs, no network.

    xvfb-run -a -s "-screen 0 1600x900x24" python tools/shot_bot_doing.py <out.png>
"""

from __future__ import annotations

import importlib.util
import shutil
import sys
import time
from pathlib import Path
from types import SimpleNamespace

_ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("shot_status_colors", _ROOT / "tools" / "shot_status_colors.py")
shot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(shot)

from cli_avatars.app import cues, inside_roster  # noqa: E402
from cli_avatars.app.hud_window import HudWindow  # noqa: E402
from cli_avatars.sprites.registry import REGISTRY, load_sprites  # noqa: E402

BOTS = {"b1wren00": ("Wren", "busy", "Inbox triage", "reading the board", 30),
        "b2quill0": ("Quill", "thinking", "Sort the made-up release notes", "drafting a note", 60),
        "b3mira00": ("Mira", "idle", "", "", 3700),
        "b4tess00": ("Tess", "idle", "", "", 3 * 3600 + 100)}


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "bot-doing.png")
    cues.play = lambda _app, _name: None
    inside_roster.Hall.paint_user = lambda *_a: None
    load_sprites(REGISTRY)
    shot.AGENTS = tuple((aid, row[0], 0) for aid, row in BOTS.items())
    stage = shot.Stage()
    now = time.time()
    for aid, (_name, status, task, line, ago) in BOTS.items():
        info = stage.agents[aid]
        info.status, info.source, info.last_seen = status, "bot", now - ago
        info.task_title, info.status_line = task, line
        stage.host._inside[aid].agent = info
    hud = HudWindow(stage.host)
    for _ in range(30):  # let the walkers settle
        hud.refresh(SimpleNamespace(agents=dict(stage.agents)))
        stage.tick(0.1)
    stage.grab().save(out)
    stage.root.destroy()


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(shot._TMP, ignore_errors=True)
