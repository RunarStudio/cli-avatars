"""Shoot CLI Avatars lite on the made-up test vault: list, Needs you filter and a task's detail at five widths.

Runs the panel on a free port and a headless Chrome/Chromium/Edge (``--mute-audio``) in a temporary profile.

    python tools/shot_lite.py [out-folder]
"""

from __future__ import annotations

import shutil
import subprocess  # noqa: TID251  # fixed argv, shell false: a headless browser for the shots
import sys
import tempfile
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from dashboard_lite import server  # noqa: E402

VIEWS = {"list": "/", "needs": "/?needs=1", "detail": "/?task=1-Projects/lantern-garden"}
SIZES = {400: 1400, 768: 1100, 1366: 860, 1920: 1080, 2560: 1440}
BROWSERS = ("google-chrome", "chromium", "chromium-browser", "chrome", "msedge")


def shoot(httpd: server.LiteServer, views: dict, sizes: dict, out: Path, prefix: str = "") -> int:
    """Shoot each view at each width from a running panel; the number of shots."""
    browser = next((found for name in BROWSERS if (found := shutil.which(name))), None)
    if browser is None:
        sys.exit("no Chrome, Chromium or Edge on PATH")
    out.mkdir(parents=True, exist_ok=True)
    base = f"http://127.0.0.1:{httpd.server_address[1]}"
    with tempfile.TemporaryDirectory() as profile:
        for name, path in views.items():
            for width, height in sizes.items():
                subprocess.run([browser, "--headless=new", "--mute-audio", "--no-first-run", "--disable-gpu",
                                f"--user-data-dir={profile}", "--hide-scrollbars", f"--window-size={width},{height}",
                                "--virtual-time-budget=4000", f"--screenshot={out / f'{prefix}{name}-{width}.png'}",
                                f"{base}{path}#{httpd.token}"], check=True, capture_output=True, timeout=60)
    return len(views) * len(sizes)


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "lite-shots")
    httpd = server.make_server(ROOT / "tests" / "fixtures" / "lite_vault", 0)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    try:
        count = shoot(httpd, VIEWS, SIZES, out)
    finally:
        httpd.shutdown()
        httpd.server_close()
    print(f"{count} shots in {out}")


if __name__ == "__main__":
    main()
