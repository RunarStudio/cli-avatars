"""CLI: python -m dtk process <mp3> [--library DIR] [--force]."""
import sys

if __name__ == "__main__":
    if sys.argv[1:2] != ["process"]:
        sys.exit("usage: python -m dtk process <mp3> [--library DIR] [--force]")
    from dtk.process.__main__ import main
    sys.exit(main(sys.argv[2:]))
