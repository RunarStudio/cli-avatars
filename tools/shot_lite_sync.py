"""Shoot the lite panel's sync badge in each state (synced, offline with changes pending, conflict) at 400 and 1366 px.

The states come from a made-up status, not from git: ``python tools/shot_lite_sync.py [out-folder]``.
"""

from __future__ import annotations

import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))

from dashboard_lite import server, sync  # noqa: E402
from shot_lite import shoot  # noqa: E402

STATES = {
    "ok": {"state": "ok", "pending": 0, "notice": ""},
    "offline": {"state": "offline", "pending": 3, "notice": ""},
    "conflict": {"state": "conflict", "pending": 1, "notice": sync.NOTICES["conflict"]},
}
SIZES = {400: 900, 1366: 760}


class StillSyncer:
    def __init__(self, status: dict):
        self.status_now = {"last_sync": "2026-12-16T10:40:00+0100", **status}

    def status(self) -> dict:
        return self.status_now

    def cycle(self, manual: bool = False) -> dict:
        return self.status_now


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "lite-shots")
    count = 0
    for name, status in STATES.items():
        httpd = server.make_server(ROOT / "tests" / "fixtures" / "lite_vault", 0, StillSyncer(status))
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        try:
            count += shoot(httpd, {name: "/?task=1-Projects/lantern-garden"}, SIZES, out, "sync-")
        finally:
            httpd.shutdown()
            httpd.server_close()
    print(f"{count} shots in {out}")


if __name__ == "__main__":
    main()
