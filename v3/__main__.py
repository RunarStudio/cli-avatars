"""``python -m v3``: F0 only ships contracts; the hub arrives in F1-F3."""

from . import __version__


def main() -> int:
    print(f"cli-avatars v3 {__version__}: contracts only (F0).")
    print("Run the gate with: python -m v3.tools.check")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
