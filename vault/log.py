"""SECOND-BRAIN.1 phase 6: the action log, one JSON line per action in ``.dungeon/log/<YYYY-MM>.<pc>.jsonl``. No Tk.

A line has the time, the PC, who (``you``, ``app``, a CLI, ``job:<name>``), the verb, a vault-relative ``ref``, ``ok``
and numbers only: never chat text or a full path. Every string passes ``redaction.redact``. Month files older than
``log.keep_days`` (30) are pruned.
"""

from __future__ import annotations

import json
import os
import re
import socket
import time
from pathlib import Path, PurePosixPath

from events import sanitize_text
from redaction import redact
from vault import layout

DIR = f"{layout.APP}/log"
VERBS = ("chat.send", "chat.reply", "order.apply", "file.write", "job.run", "error", "selfcheck")
KEEP_DAYS = 30
TAIL_BYTES = 64 * 1024
_NUMBER = re.compile(r"^[a-z][a-z_]{0,23}$")
_FILE = re.compile(r"^(\d{4})-(\d{2})\.[a-z0-9-]+\.jsonl$")


def this_pc() -> str:
    """This PC's name in log and job file names."""
    return layout.slug(socket.gethostname() or "pc")


def keep_days(config: object) -> int:
    raw = config.get("log") if isinstance(config, dict) else None
    raw = raw.get("keep_days") if isinstance(raw, dict) else None
    return raw if isinstance(raw, int) and not isinstance(raw, bool) and 1 <= raw <= 3650 else KEEP_DAYS


def path(root: Path | str, month: str, name: str) -> Path:
    return Path(root) / DIR / f"{month}.{name}.jsonl"


def write(root: Path | str, who: str, verb: str, ref: str = "", ok: bool = True, pc: str | None = None,
          now: float | None = None, **numbers) -> bool:
    """Append one line; ``False`` when it could not be written. Keyword values that are not numbers are dropped."""
    if verb not in VERBS:
        raise ValueError(f"unknown verb {verb!r}")
    moment = time.time() if now is None else now
    name = pc or this_pc()
    row = {"t": time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(moment)), "pc": name,
           "who": sanitize_text(redact(str(who)), 40), "verb": verb}
    if _relative(ref):
        row["ref"] = sanitize_text(redact(ref), 120)
    row["ok"] = bool(ok)
    row.update({k: v for k, v in numbers.items()
                if _NUMBER.match(k) and isinstance(v, (int, float)) and not isinstance(v, bool)})
    target = path(root, time.strftime("%Y-%m", time.localtime(moment)), name)
    if not Path(root).is_dir():
        return False
    try:
        target.parent.mkdir(parents=True, exist_ok=True)
        with open(target, "a", encoding="utf-8", newline="\n") as handle:
            handle.write(json.dumps(row) + "\n")
    except OSError:
        return False
    return True


def _relative(ref: object) -> bool:
    if not isinstance(ref, str) or not ref or "\\" in ref or re.match(r"^[A-Za-z]:|^~", ref):
        return False
    pure = PurePosixPath(ref)
    return not pure.is_absolute() and ".." not in pure.parts


def month(root: Path | str, month: str | None = None, pc: str | None = None) -> list[dict]:
    """The lines of one month file of one PC (this month, this PC by default), its last 64 KB only."""
    target = path(root, month or time.strftime("%Y-%m"), pc or this_pc())
    try:
        with open(target, "rb") as handle:
            size = handle.seek(0, os.SEEK_END)
            handle.seek(max(0, size - TAIL_BYTES))
            data = handle.read(TAIL_BYTES)
    except OSError:
        return []
    lines = data.decode("utf-8", errors="replace").splitlines()
    rows = []
    for line in lines[1:] if size > TAIL_BYTES else lines:
        try:
            row = json.loads(line)
        except ValueError:
            continue
        if isinstance(row, dict):
            rows.append(row)
    return rows


def prune(root: Path | str, days: int = KEEP_DAYS, now: float | None = None) -> int:
    """Delete month files whose month ended more than ``days`` ago; the number deleted."""
    cutoff = (time.time() if now is None else now) - days * 86400
    gone = 0
    try:
        names = os.listdir(Path(root) / DIR)
    except OSError:
        return 0
    for name in names:
        match = _FILE.match(name)
        if not match:
            continue
        year, mon = int(match.group(1)), int(match.group(2))
        end = time.mktime((year + mon // 12, mon % 12 + 1, 1, 0, 0, 0, 0, 0, -1))
        if end < cutoff:
            try:
                os.unlink(Path(root) / DIR / name)
                gone += 1
            except OSError:
                pass
    return gone
