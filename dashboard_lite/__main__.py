"""Run the lite panel: ``python -m dashboard_lite --vault <folder> [--port N] [--open]``."""

from __future__ import annotations

import argparse
import sys
import webbrowser
from pathlib import Path

from dashboard_lite import login, server, sync


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m dashboard_lite", description="CLI Avatars lite: tasks panel")
    parser.add_argument("--vault", required=True, type=Path,
                        help="the vault folder (1-Projects or 10 - Projects, or a parent of cli-avatars-dungeon)")
    parser.add_argument("--port", type=int, default=0, help="port on 127.0.0.1 (default: a free one)")
    parser.add_argument("--config", type=Path, help=f"sync config (default: {sync.CONFIG_NAME} in the app data dir)")
    parser.add_argument("--open", action="store_true", help="open the panel in the default browser")
    args = parser.parse_args(argv)
    if not args.vault.is_dir():
        parser.error("--vault is not a folder")
    syncer = sync.Syncer(args.vault.resolve(), sync.load_config(args.config or sync.config_path()))
    keeper = login.Login(login.config_path(), remote_url=syncer.remote_url, cwd=args.vault.resolve())
    httpd = server.make_server(args.vault.resolve(), args.port, syncer, keeper)
    syncer.start()
    print(f"CLI Avatars lite: {server.url(httpd)}  (Ctrl+C stops it)", flush=True)
    if args.open:
        webbrowser.open(server.url(httpd))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        syncer.stop()
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
