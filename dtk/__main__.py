"""CLI: python -m dtk process <mp3> [--library DIR] [--force] | python -m dtk serve [--library DIR] [--port N]."""
import sys

if __name__ == "__main__":
    cmd = sys.argv[1:2]
    if cmd == ["process"]:
        from dtk.process.__main__ import main
    elif cmd == ["serve"]:
        from dtk.player.__main__ import main
    else:
        sys.exit("usage: python -m dtk process <mp3> [--library DIR] [--force]\n"
                 "       python -m dtk serve [--library DIR] [--port N]")
    sys.exit(main(sys.argv[2:]))
