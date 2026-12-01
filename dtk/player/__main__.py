"""CLI: python -m dtk serve [--library DIR] [--port N]."""
from __future__ import annotations

import argparse

from dtk.process.library import DEFAULT_LIBRARY

from .server import make_server


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="dtk serve", description="Serve the song library and the player on 127.0.0.1")
    ap.add_argument("--library", default=str(DEFAULT_LIBRARY), help=f"song library folder (default {DEFAULT_LIBRARY})")
    ap.add_argument("--port", type=int, default=8765)
    a = ap.parse_args(argv)
    httpd = make_server(a.library, a.port)
    print(f"DTK player: http://127.0.0.1:{httpd.server_address[1]}/  (library {a.library}, Ctrl+C to stop)")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    httpd.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
