"""VAULT.2 evidence: the Foro tab on a fixture vault with two made-up task threads. Temporary HOME, data folder and
vault (removed after); stub CLIs that never run. Run it under Xvfb:

    xvfb-run -a -s "-screen 0 1366x768x24" python tools/shot_vault_forum.py <out-dir>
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


def threads(vault: Path) -> None:
    """Two task threads with a made-up conversation and evolution."""
    from vault import chatlog

    base = time.time() - 3 * 3600
    talk = {"doing": [("You", "Which corner of the orchard first?"), ("Claude", "The north one: it gets the frost."),
                      ("You", "ok, moving it to doing"), ("You", "moved todo → doing")],
            "blocked": [("Claude", "The fence needs posts before the paint."), ("You", "Waiting on the posts.")]}
    for path in sorted((vault / "1-Projects").glob("*/tasks/*.md")):
        text = path.read_text(encoding="utf-8")
        for status, lines in list(talk.items()):
            if f"status: {status}" in text:
                for n, (who, said) in enumerate(lines):
                    chatlog.append(path.with_name(path.stem + ".chat.md"), who, said, when=base + n * 600)
                del talk[status]
                break


def main(out: Path) -> int:
    import make_vault

    out.mkdir(parents=True, exist_ok=True)
    from cli_avatars.app import main as app_main
    from cli_avatars.app import shell

    vault = _TMP / "vault"
    make_vault.make(vault, "small", 7)
    threads(vault)
    shell.CONFIG_PATH = _TMP / "config.json"
    shell.CONFIG_PATH.write_text(json.dumps({"vault": {"root": str(vault)}, "desktop": {"bootcheck": False}}),
                                 encoding="utf-8")
    real_run = shell.OverlayApp.run

    def run(app) -> None:
        root = app.root
        root.after(200, lambda: root.geometry(f"{W}x{H}+0+0"))
        app.scanner.get_agents = fakes

        def shot() -> None:
            grab().save(out / "forum-1366.png")
            app.root.destroy()

        root.after(6000, lambda: app.dungeon.show_center("forum"))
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
