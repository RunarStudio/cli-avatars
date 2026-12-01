"""CLI: python -m dtk process <mp3 | link> [--library DIR] [--force] | python -m dtk serve [--library DIR] [--port N] [--open] | python -m dtk pack [--out DIR]."""
import sys

if __name__ == "__main__":
    cmd = sys.argv[1:2]
    if cmd == ["process"]:
        from dtk.process.__main__ import main
    elif cmd == ["serve"]:
        from dtk.player.__main__ import main
    elif cmd == ["pack"]:
        from dtk.pack.__main__ import main
    else:
        sys.exit("usage: python -m dtk process <mp3 | YouTube or Spotify link> [--library DIR] [--force]\n"
                 "       python -m dtk serve [--library DIR] [--port N] [--open]\n"
                 "       python -m dtk pack [--out DIR]")
    sys.exit(main(sys.argv[2:]))
