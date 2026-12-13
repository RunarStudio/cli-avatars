"""Room labels evidence: the whole Dungeon on a made-up vault with a crowd of idle bots, then one grab.

Made-up vault, bots and tasks in a temporary folder; no real session, CLI or board is read. Run under Xvfb:

    xvfb-run -a -s "-screen 0 1600x1000x24" python tools/shot_room_titles.py <out.png>
"""

from __future__ import annotations

import json
import os
import socket
import sys
import tempfile
import time
from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(_ROOT))
sys.path.insert(0, str(_ROOT / "tools"))

_WORK = Path(tempfile.mkdtemp(prefix="room-titles-"))
_DATA = _WORK / "data"
os.environ["CLI_AVATARS_DATA_DIR"] = str(_DATA)
os.environ["HOME"] = str(_WORK / "home")
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as _probe:
    _probe.bind(("127.0.0.1", 0))
    os.environ["CLI_AVATARS_PORT"] = str(_probe.getsockname()[1])

BOTS = ("Gate Reviewer", "Vault Curator", "Drift Owl", "Mail Sorter", "Reef Helper", "Pipeline Auditor",
        "Release Owl", "Lantern Scribe")
W, H = 1500, 900


def stage():
    """The app on the fixture vault, its bots shown in the Dungeon and idle."""
    import make_vault
    from bots.service import BotService
    from bots.status_source import SourceConfig
    from cli_avatars.app import first_run, shell
    from cli_avatars.app import main as app_main

    _DATA.mkdir(parents=True)
    (_WORK / "home").mkdir()
    vault = _WORK / "vault"
    make_vault.make(vault, "small", 7)
    config = _WORK / "config.json"
    config.write_text(json.dumps({"vault": {"root": str(vault)}, "desktop": {"bootcheck": False}}), encoding="utf-8")
    shell.CONFIG_PATH = config
    roster = {"schema_version": 1, "groups": [{"name": "Crew", "collapsed": False, "order": 0, "bots": [
        {"name": name, "emoji": "", "skin": skin} for name, skin in zip(BOTS, ("caine", "meowatar", "amongo", "ponmi")
                                                                         * 2, strict=True)]}]}
    example = _WORK / "roster.json"
    example.write_text(json.dumps(roster), encoding="utf-8")
    service = BotService(_DATA, runner=lambda *_args: 1)
    from bots import roster as rosters

    with service._lock:
        service._roster = rosters.load_example(example)
        service._can_save = True
        service._write_roster()
    service.save_source(SourceConfig(kind="folder", folder="status-local"))
    folder = _DATA / "bots" / "status-local" / "status"
    folder.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    for group, bots in service.sections():
        service.set_show(group.id, True)
        for bot, _status in bots:
            payload = {"schema_version": 1, "bot": bot.id, "state": "idle", "line": "", "updated_at": stamp}
            (folder / f"{bot.id}.json").write_text(json.dumps(payload) + "\n", encoding="utf-8")
    first_run.vault_start(_DATA, config)
    app = shell.OverlayApp()
    app.root.geometry(f"{W}x{H}+0+0")
    app_main._open_atelier(app, _DATA)
    app.root.update()
    app.root.event_generate("<Motion>", warp=True, x=4, y=4)  # no hover card in the shot
    return app


def settle(app, seconds: float) -> None:
    end = time.time() + seconds
    while time.time() < end:
        app.root.update()
        time.sleep(0.02)


def main() -> None:
    from PIL import ImageGrab

    out = Path(sys.argv[1] if len(sys.argv) > 1 else "room-titles.png")
    app = stage()
    settle(app, float(sys.argv[2]) if len(sys.argv) > 2 else 8.0)
    top = app.dungeon.win if hasattr(app.dungeon, "win") else app.root
    x, y = top.winfo_rootx(), top.winfo_rooty()
    ImageGrab.grab(bbox=(x, y, x + top.winfo_width(), y + top.winfo_height()),
                   xdisplay=os.environ.get("DISPLAY")).save(out)
    print("wrote", out, top.winfo_width(), top.winfo_height())
    app.root.destroy()


if __name__ == "__main__":
    main()
