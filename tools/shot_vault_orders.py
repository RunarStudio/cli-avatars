"""VAULT.3 evidence: an Atelier turn whose reply carries ``ROOM new``; the order line in the chat and the new room on
the floor. Temporary HOME, data folder and vault (removed after); the fake ``claude`` of the room chat tests (canned
reply, no network). Run it under Xvfb:

    xvfb-run -a -s "-screen 0 1366x768x24" python tools/shot_vault_orders.py <out-dir>
"""

from __future__ import annotations

import json
import os
import shutil
import socket
import sys
import tempfile
import time
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
for extra in (ROOT, ROOT / "tools", ROOT / "tests"):
    sys.path.insert(0, str(extra))
_TMP = Path(tempfile.mkdtemp(prefix="vault-orders-shot-"))
os.environ.update(HOME=str(_TMP / "home"), USERPROFILE=str(_TMP / "home"), CLI_AVATARS_DATA_DIR=str(_TMP / "data"))
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as _probe:
    _probe.bind(("127.0.0.1", 0))
    os.environ["CLI_AVATARS_PORT"] = str(_probe.getsockname()[1])
W, H = 1366, 768
PROMPT = "Ábreme una sala para podar el huerto, en el proyecto jardín."
REPLY = "Hecho: la sala queda abierta al este del Atelier.\nROOM new Podar el huerto | jardin"


def main(out: Path) -> int:
    import make_vault
    from PIL import ImageGrab

    from cli_avatars.app import first_run, shell
    from cli_avatars.app import main as app_main
    from cli_avatars.model.room import save_binary_pin
    from cli_avatars.runner import cli_runner
    from room_chat_fake import install

    out.mkdir(parents=True, exist_ok=True)
    data, vault = _TMP / "data", _TMP / "vault"
    for folder in (data, _TMP / "home"):
        folder.mkdir(parents=True, exist_ok=True)
    make_vault.make(vault, "small", 7)
    for path in vault.glob("1-Projects/*/tasks/*.md"):
        path.write_text(path.read_text(encoding="utf-8").replace("status: doing", "status: todo"), encoding="utf-8")
    (vault / "fake-replies.json").write_text(json.dumps([REPLY]), encoding="utf-8")
    config = _TMP / "config.json"
    config.write_text(json.dumps({"vault": {"root": str(vault)}, "desktop": {"bootcheck": False}}), encoding="utf-8")
    shell.CONFIG_PATH = config
    pin = cli_runner.confirm_binary(cli_runner.resolve_binary("claude", finder=lambda _n: str(install(_TMP))))
    save_binary_pin(data, "claude", pin.path, pin.size, pin.mtime_ns, pin.shim)
    first_run.vault_start(data, config)
    app = shell.OverlayApp()
    app.root.geometry(f"{W}x{H}+0+0")
    app_main._open_atelier(app, data)
    pane = app._chat_window._room
    app._chat_window._entry.insert(0, PROMPT)
    app._chat_window._on_enter(SimpleNamespace())
    end = time.time() + 12
    while time.time() < end:
        app.root.update()
        time.sleep(0.03)
    ImageGrab.grab(bbox=(0, 0, W, H), xdisplay=os.environ.get("DISPLAY")).convert("RGB").save(out / "orders-1366.png")
    made = (vault / "1-Projects/jardin/tasks/podar-el-huerto.md").is_file()
    print("room note written:", made, "| runs left:", len(pane._runs))
    app.root.destroy()
    return 0 if made else 1


if __name__ == "__main__":
    try:
        code = main(Path(sys.argv[1]))
    finally:
        shutil.rmtree(_TMP, ignore_errors=True)
    raise SystemExit(code)
