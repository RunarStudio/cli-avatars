"""Shoot the lite panel's Bitbucket sign-in (no session, the form, signed in, a refused token) at 400 and 1366 px.

The states come from a made-up login and sync status, never from Bitbucket or git: ``python tools/shot_lite_login.py
[out-folder]``. For the refused token a shot-only script fills and sends the form.
"""

from __future__ import annotations

import shutil
import sys
import tempfile
import threading
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))

from dashboard_lite import login, server, sync  # noqa: E402
from shot_lite import shoot  # noqa: E402
from shot_lite_sync import StillSyncer  # noqa: E402

NAME = "Mira Lanternwright"
OFF = {"state": "off", "name": ""}
ON = {"state": "on", "name": NAME}
AUTH = {"state": "auth", "pending": 2, "notice": sync.NOTICES["auth"]}
SYNCED = {"state": "ok", "pending": 0, "notice": ""}
STATES = {"off": (OFF, AUTH, "/"), "form": (OFF, AUTH, "/?login=1"), "on": (ON, SYNCED, "/?login=1"),
          "error": (OFF, AUTH, "/?login=1")}
SIZES = {400: 900, 1366: 760}
SEND = """addEventListener("load", () => setTimeout(() => {
  const email = document.getElementById("login-email");
  email.value = "someone@example.invalid";
  document.getElementById("login-token").value = "not-a-real-token";
  document.getElementById("login-form").requestSubmit();
  email.value = "";
}, 300));
"""


class StillLogin:
    def __init__(self, status: dict):
        self.now = status

    def status(self) -> dict:
        return self.now

    def sign_in(self, email: object, token: object) -> dict:
        raise login.LoginError("bad")

    def sign_out(self) -> dict:
        return OFF


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "lite-shots")
    count = 0
    with tempfile.TemporaryDirectory() as tmp:
        static = Path(tmp)
        for item in server.STATIC.iterdir():
            shutil.copy(item, static / item.name)
        (static / "shot.js").write_text(SEND, encoding="utf-8")
        page = (static / "index.html").read_text(encoding="utf-8")
        (static / "index.html").write_text(page.replace("</body>", '<script src="/shot.js"></script>\n</body>'),
                                           encoding="utf-8")
        for name, (state, sync_state, path) in STATES.items():
            files = dict(server.FILES, **({"/shot.js": ("shot.js", "text/javascript")} if name == "error" else {}))
            with mock.patch.object(server, "STATIC", static), mock.patch.object(server, "FILES", files):
                httpd = server.make_server(ROOT / "tests" / "fixtures" / "lite_vault", 0, StillSyncer(sync_state),
                                           StillLogin(state))
                threading.Thread(target=httpd.serve_forever, daemon=True).start()
                try:
                    count += shoot(httpd, {name: path}, SIZES, out, "login-")
                finally:
                    httpd.shutdown()
                    httpd.server_close()
    print(f"{count} shots in {out}")


if __name__ == "__main__":
    main()
