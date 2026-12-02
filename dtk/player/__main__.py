"""CLI: python -m dtk serve [--library DIR] [--port N] [--open]."""
from __future__ import annotations

import argparse
import webbrowser

from dtk.process.library import DEFAULT_LIBRARY

from .server import make_server


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="dtk serve", description="Serve the song library and the player on 127.0.0.1")
    ap.add_argument("--library", default=str(DEFAULT_LIBRARY), help=f"song library folder (default {DEFAULT_LIBRARY})")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--open", action="store_true", help="open the player in the default browser")
    a = ap.parse_args(argv)
    httpd = make_server(a.library, a.port)
    url = f"http://127.0.0.1:{httpd.server_address[1]}/"
    print(f"DTK player: {url}  (library {a.library}, Ctrl+C to stop)", flush=True)
    if a.open:
        webbrowser.open(url)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    httpd.jobs.close()
    httpd.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
