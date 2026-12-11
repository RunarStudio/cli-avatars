"""One command for the checks: the unittest suite, ``overlay.py --selftest`` and ``--bootcheck-only``.

    python tools/run_tests.py [--slow]

Prints each step's output, then one summary line; exit 0 when every step passed, else 1. ``--slow`` sets
``CLI_AVATARS_SLOW=1`` for the tests that wait for it. Run it under a display (or Xvfb) so the Tk probes run.
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess  # noqa: TID251  # fixed argv, shell false: runs this repo's own Python checks
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STEPS = (
    ("tests", [sys.executable, "-m", "unittest", "discover", "-s", "tests"]),
    ("selftest", [sys.executable, "overlay.py", "--selftest"]),
    ("bootcheck", [sys.executable, "overlay.py", "--bootcheck-only"]),
)


def counts(output: str) -> str:
    """``2456 run, 7 failed, 2 errors, 19 skipped`` from unittest's last lines."""
    ran = re.search(r"^Ran (\d+) tests?", output, re.MULTILINE)
    found = {k: int(v) for k, v in re.findall(r"(failures|errors|skipped)=(\d+)", output)}
    return (f"{ran.group(1) if ran else '?'} run, {found.get('failures', 0)} failed, {found.get('errors', 0)} errors, "
            f"{found.get('skipped', 0)} skipped")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--slow", action="store_true", help="also run the slow set (CLI_AVATARS_SLOW=1)")
    args = parser.parse_args(argv)
    env = dict(os.environ, **({"CLI_AVATARS_SLOW": "1"} if args.slow else {}))
    parts, ok = [], True
    for name, command in STEPS:
        result = subprocess.run(command, cwd=ROOT, env=env, capture_output=True, text=True, shell=False)
        output = result.stdout + result.stderr
        print(output, end="" if output.endswith("\n") else "\n")
        passed = result.returncode == 0
        ok = ok and passed
        parts.append(f"{name} {'ok' if passed else 'FAIL'}" + (f" ({counts(output)})" if name == "tests" else ""))
    print(" · ".join(parts))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
