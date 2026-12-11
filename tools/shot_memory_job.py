"""SECOND-BRAIN.1 phase 6 evidence: the Log tab on a fixture vault with made-up memory lines, after one memory job run
(three lines folded into a theme) and a few chat and order lines. Temporary HOME, data folder and vault (removed
after); stub CLIs that never run. Run it under Xvfb:

    xvfb-run -a -s "-screen 0 1366x768x24" python tools/shot_memory_job.py <out-dir>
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


def memory(vault: Path) -> None:
    """Made-up learnings (three on the same theme from two topics), a log of the morning and one memory job run."""
    from vault import jobs, memjob
    from vault import log as vlog

    learn = vault / "3-Resources" / "Memory" / "Learnings"
    learn.mkdir(parents=True, exist_ok=True)
    (learn / "garden.md").write_text(
        "---\ntype: learning\nname: garden\n---\n# garden\n"
        "- Water the tomatoes early, before the sun (learning, [[Topics/home/garden]], 2031-03-02)\n"
        "- Paint the fence in spring (learning, [[Topics/home/fence]], 2031-03-03)\n"
        "- water tomatoes early before sun (learning, [[Topics/home/balcony]], 2031-03-09)\n"
        "- Water the tomatoes early before the hot sun (decision, [[Topics/home/garden]], 2031-03-20)\n",
        encoding="utf-8")
    base = time.time() - 3 * 3600
    for n, (who, verb, ref) in enumerate((("you", "chat.send", "Journal/today.md"),
                                          ("claude", "chat.reply", "Journal/today.md"),
                                          ("orchestrator", "order.apply", "1-Projects/garden/tasks/rake.md"))):
        sizes = {"files": 1} if verb == "order.apply" else {"chars": 40 + n * 25}
        vlog.write(vault, who, verb, ref=ref, now=base + n * 300, **sizes)
    clock = jobs.Clock(vault, now=lambda: base + 1800)
    memjob.register(clock, {}, vault)
    clock.tick()


def main(out: Path) -> int:
    import make_vault

    out.mkdir(parents=True, exist_ok=True)
    from cli_avatars.app import main as app_main
    from cli_avatars.app import shell

    vault = _TMP / "vault"
    make_vault.make(vault, "small", 7)
    memory(vault)
    shell.CONFIG_PATH = _TMP / "config.json"
    shell.CONFIG_PATH.write_text(json.dumps({"vault": {"root": str(vault)}, "desktop": {"bootcheck": False}}),
                                 encoding="utf-8")
    real_run = shell.OverlayApp.run

    def run(app) -> None:
        root = app.root
        root.after(200, lambda: root.geometry(f"{W}x{H}+0+0"))
        app.scanner.get_agents = fakes

        def shot() -> None:
            grab().save(out / "log-1366.png")
            app.root.destroy()

        root.after(6000, lambda: app.dungeon.show_center("log"))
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
