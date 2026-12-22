"""One-command gate: ``python -m v3.tools.check`` (exit 0 when all green)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Callable

from . import rules

CHECKS: tuple[tuple[str, Callable[[Path], list[rules.Violation]]], ...] = (
    ("contracts", rules.contract_violations),
    ("layers", rules.layer_violations),
    ("no-engine-literals-in-hub", rules.engine_literal_violations),
    ("no-person-hardcoded", rules.person_violations),
    ("no-id-slicing", rules.id_slicing_violations),
)


def run(root: Path | None = None) -> int:
    root = root or rules.repo_root()
    failed = 0
    for name, check in CHECKS:
        violations = check(root)
        if violations:
            failed += 1
            print(f"FAIL  {name}  ({len(violations)})")
            for v in violations:
                print(f"      {v}")
        else:
            print(f"OK    {name}")
    print("check: all green" if not failed else f"check: {failed} failed")
    return 1 if failed else 0


def main() -> int:
    return run()


if __name__ == "__main__":
    sys.exit(main())
