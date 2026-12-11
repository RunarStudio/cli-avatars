"""SECOND-BRAIN.1 phase 6: the memory job on the vault's ``3-Resources/Memory``. No Tk, 0 tokens: it never starts a CLI.

Every ``memory.job.every`` (``24h`` by default; ``15m``…``7d`` or ``off``) or Run now, on the keeper PC only
(``memory.job.keeper`` in config.json; unset, the first PC to run it claims the vault in ``.dungeon/vault.json``).
One run: deleted themes undone -> the curator's merge of the inbox (no git) -> fold themes -> rebuild ``MEMORY.md`` ->
measure the memory lines. A failure at any step puts every file it touched back byte for byte.
"""

from __future__ import annotations

import importlib.util
import json
import os
import re
import sys
import time
from pathlib import Path

from vault import fold, layout

NAME = "memory"
DEFAULT, LOW, HIGH = 86400, 900, 7 * 86400
UNITS = {"m": 60, "h": 3600, "d": 86400}
STEPS = ("_undo", "_merge", "_fold", "_index", "_measure")
SCOPE = (fold.MEMORY, fold.FOLDED)


def _job(config: object) -> dict:
    raw = config.get("memory") if isinstance(config, dict) else None
    raw = raw.get("job") if isinstance(raw, dict) else None
    return raw if isinstance(raw, dict) else {}


def every(config: object) -> int | None:
    """The interval in seconds, ``None`` for ``off``; a bad or out-of-range value gives 24 h."""
    raw = _job(config).get("every", "24h")
    return None if raw == "off" else _seconds(raw) or DEFAULT


def valid(raw: str) -> bool:
    """``off`` or ``15m``…``7d``."""
    return raw == "off" or _seconds(raw) is not None


def _seconds(raw: object) -> int | None:
    match = re.fullmatch(r"(\d{1,4})([mhd])", raw.strip()) if isinstance(raw, str) else None
    seconds = int(match.group(1)) * UNITS[match.group(2)] if match else 0
    return seconds if LOW <= seconds <= HIGH else None


def label(seconds: int | None) -> str:
    if seconds is None:
        return "off"
    for unit in ("d", "h", "m"):
        if seconds % UNITS[unit] == 0 and (unit != "d" or seconds > UNITS["d"]):
            return f"{seconds // UNITS[unit]}{unit}"
    return f"{seconds}s"


def span(seconds: float) -> str:
    """A rounded-down duration for people: ``3d``, ``23h``, ``5m``; at least ``1m``."""
    seconds = max(60, int(seconds))
    for unit, least in (("d", 2 * UNITS["d"]), ("h", UNITS["h"])):
        if seconds >= least:
            return f"{seconds // UNITS[unit]}{unit}"
    return f"{seconds // 60}m"


def keeper(config: object, root: Path | str, pc: str, claim: bool = True) -> bool:
    """This PC runs the job: ``memory.job.keeper`` when set, else the PC named in ``vault.json`` (claimed if none)."""
    own = _job(config).get("keeper")
    if isinstance(own, bool):
        return own
    path = Path(root) / layout.SETTINGS
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return True
    holder = data.get("keeper") if isinstance(data, dict) else None
    if isinstance(holder, str) and holder:
        return holder == pc
    if claim and isinstance(data, dict):
        temp = path.with_name(path.name + ".tmp")
        try:
            temp.write_text(json.dumps({**data, "keeper": pc}, indent=2) + "\n", encoding="utf-8")
            os.replace(temp, path)
        except OSError:
            pass
    return True


def register(clock, config, root: Path | str) -> None:
    """The memory job on ``clock``; ``config`` is a dict or a function giving the live one."""
    live = config if callable(config) else (lambda: config)
    clock.add(NAME, lambda: every(live()) if keeper(live(), root, clock.pc) else None, lambda now: run(root, now),
              allowed=lambda: keeper(live(), root, clock.pc))


def run(root: Path | str, now: float | None = None) -> dict:
    """One run; the numbers it logs. Raises after putting every file back when a step fails."""
    root = Path(root)
    now = time.time() if now is None else now
    saved = _snapshot(root)
    try:
        _undo(root)
        items = _merge(root, now)
        before = _measure(root)
        folded, themes = _fold(root)
        _index(root)
        after = _measure(root)
    except BaseException:
        _restore(root, saved)
        raise
    return {"items": items, "folded": folded, "themes": themes, "chars_before": before, "chars_after": after}


def _undo(root: Path) -> list[str]:
    return fold.undo_deleted(root)


def _merge(root: Path, now: float) -> int:
    """The curator's merge of ``Memory/inbox`` into Learnings and Topics, without git; the new items."""
    curator = _curator()
    memory = root / fold.MEMORY
    inbox = memory / curator.INBOX
    if not inbox.is_file() or inbox.is_symlink():
        return 0
    handle = curator.lock(memory)
    try:
        merged = inbox.read_bytes()
    finally:
        curator.unlock(handle)
    day = time.strftime("%Y-%m-%d", time.localtime(now))
    new, _files = curator.merge(memory, curator.parse(merged.decode("utf-8", errors="replace")), day)
    curator.clear(memory, merged)
    return new


def _fold(root: Path) -> tuple[int, int]:
    todo = fold.plan(root)
    return fold.apply(root, todo), len(todo.themes)


def _index(root: Path) -> None:
    """``MEMORY.md`` rebuilt from the files: Themes, Learnings, Topics, sorted; written only when it changed."""
    memory = root / fold.MEMORY
    parts = ["# Memory\n"]
    for head, glob in (("Themes", "Themes/*.md"), ("Learnings", "Learnings/*.md"), ("Topics", "Topics/*/*.md")):
        links = sorted(p.relative_to(memory).with_suffix("").as_posix() for p in memory.glob(glob))
        parts.append(f"\n## {head}\n" + "".join(f"- [[{link}]]\n" for link in links))
    text = "".join(parts).encode("utf-8")
    path = memory / "MEMORY.md"
    if not path.is_file() or path.read_bytes() != text:
        memory.mkdir(parents=True, exist_ok=True)
        path.write_bytes(text)


def _measure(root: Path) -> int:
    return len("\n".join(fold.block_lines(root)))


def _curator():
    found = sys.modules.get("memory_curator")
    if found is not None:
        return found
    from bundle_paths import asset_path

    spec = importlib.util.spec_from_file_location("memory_curator", asset_path("tools", "memory_curator.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    sys.modules["memory_curator"] = module
    return module


def _snapshot(root: Path) -> tuple[dict, set]:
    files, dirs = {}, set()
    for top in SCOPE:
        base = root / top
        if base.is_dir():
            dirs.add(base)
            for path in base.rglob("*"):
                if path.is_dir():
                    dirs.add(path)
                else:
                    files[path] = path.read_bytes()
    state = root / fold.STATE
    if state.is_file():
        files[state] = state.read_bytes()
    return files, dirs


def _restore(root: Path, saved: tuple[dict, set]) -> None:
    files, dirs = saved
    for top in SCOPE:
        base = root / top
        found = sorted(base.rglob("*"), reverse=True) + [base] if base.is_dir() else []
        for path in found:
            if path.is_dir():
                if path not in dirs and not any(path.iterdir()):
                    path.rmdir()
            elif path not in files:
                path.unlink()
    state = root / fold.STATE
    if state.is_file() and state not in files:
        state.unlink()
    for path, data in files.items():
        if not path.is_file() or path.read_bytes() != data:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
