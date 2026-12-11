"""SECOND-BRAIN.1 phase 7 evidence: the PARA tab on a fixture vault with made-up projects, an area with habits, a
task waiting on someone and two Inbox items, after one tick of the rituals. Temporary HOME, data folder and vault
(removed after); stub CLIs that never run. Run it under Xvfb:

    xvfb-run -a -s "-screen 0 1366x768x24" python tools/shot_para_rituals.py <out-dir>
"""

from __future__ import annotations

import json
import os
import shutil
import stat
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))
_TMP = Path(tempfile.mkdtemp(prefix="vault-shot-"))
for name in ("home", "data", "bin"):
    (_TMP / name).mkdir()
os.environ.update(HOME=str(_TMP / "home"), USERPROFILE=str(_TMP / "home"), CLI_AVATARS_DATA_DIR=str(_TMP / "data"))
os.environ["PATH"] = str(_TMP / "bin") + os.pathsep + os.environ.get("PATH", "")
for cli in ("claude", "grok"):
    stub = _TMP / "bin" / cli
    stub.write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
    stub.chmod(stub.stat().st_mode | stat.S_IXUSR)
W, H = 1366, 768


def grab():
    from PIL import ImageGrab

    return ImageGrab.grab(bbox=(0, 0, W, H), xdisplay=os.environ.get("DISPLAY")).convert("RGB")


def fakes() -> dict:
    from cli_avatars.model.agent import AgentInfo

    now = time.time()
    return {"c1a2": AgentInfo(agent_id="c1a2", name="Atelier", skin="", status="busy", source="claude",
                              project="vault", last_seen=now),
            "g7b8": AgentInfo(agent_id="g7b8", name="Scout", skin="", status="idle", source="grok",
                              project="vault", last_seen=now - 5)}


def para(vault: Path) -> None:
    """An area with habits and a task waiting on someone, two Inbox items, then one tick of the rituals."""
    from vault import jobs, rituals

    area = vault / "2-Areas" / "home"
    (area / "tasks").mkdir(parents=True, exist_ok=True)
    (area / "CONTEXT.md").write_text("---\ntype: area\ngoal: a calm home\nnext: sort the attic\n---\n# Home\n\n"
                                     "## Habits\n- [ ] water the plants\n- [ ] ten minutes of piano\n", encoding="utf-8")
    (area / "tasks" / "paint-the-hallway.md").write_text(
        "---\ntype: task\ntitle: Paint the hallway\nstatus: blocked\nwaiting: the neighbour's ladder\n---\n"
        "# Paint the hallway\n", encoding="utf-8")
    (vault / "0-Inbox" / "inbox.md").write_text("# Inbox\n\n- Fix the bike light\n- Ideas for the reading nook\n",
                                                encoding="utf-8")
    clock = jobs.Clock(vault, now=lambda: time.time() - 2 * 3600)
    rituals.register(clock, {}, vault)
    clock.tick()


def main(out: Path) -> int:
    import make_vault

    out.mkdir(parents=True, exist_ok=True)
    from cli_avatars.app import main as app_main
    from cli_avatars.app import shell

    vault = _TMP / "vault"
    make_vault.make(vault, "small", 7)
    para(vault)
    shell.CONFIG_PATH = _TMP / "config.json"
    shell.CONFIG_PATH.write_text(json.dumps({"vault": {"root": str(vault)}, "desktop": {"bootcheck": False}}),
                                 encoding="utf-8")
    real_run = shell.OverlayApp.run

    def run(app) -> None:
        root = app.root
        root.after(200, lambda: root.geometry(f"{W}x{H}+0+0"))
        app.scanner.get_agents = fakes

        def shot() -> None:
            grab().save(out / "para-1366.png")
            app.root.destroy()

        root.after(6000, lambda: app.dungeon.show_center("para"))
        root.after(9000, shot)
        real_run(app)

    shell.OverlayApp.run = run
    try:
        app_main.main([])
    except SystemExit:
        pass
    return 0


if __name__ == "__main__":
    try:
        code = main(Path(sys.argv[1]))
    finally:
        shutil.rmtree(_TMP, ignore_errors=True)
    raise SystemExit(code)
