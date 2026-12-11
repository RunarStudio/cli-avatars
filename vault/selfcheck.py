"""VAULT.1: start-up self-check rows 1-4 for the vault, run inside the boot check when ``vault.root`` is set. No Tk.

Each check returns ``(status, detail)`` like the boot check's own: read-only, except one temp file written and
removed in the vault root. Details stay in the boot check's plain alphabet (no paths).
"""

from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path

from vault import layout, store

NOTES_CAP = 200
CONFLICT = ("conflict", "conflicted")


def checks(config: object, found=None) -> list[tuple[str, object]]:
    """``(name, callable)`` rows for ``config``; none when the vault is off. ``found(cli)`` adds ``chat_backends``."""
    root = layout.root_from(config)
    if root is None:
        return []
    rows = [("vault_root", lambda: check_root(root)), ("vault_notes", lambda: check_notes(root)),
            ("vault_config", lambda: check_config(root))]
    rows += [("chat_backends", lambda: check_backends(config, found))] if found is not None else []
    brain = layout.brain_from(config)
    rows += [("vault_brain", lambda: check_brain(brain))] if brain is not None else []
    own = config.get("brain") if isinstance(config, dict) else None
    return rows + ([("vault_commands", lambda: check_commands(config))] if isinstance(own, dict)
                   and "commands" in own else [])


def check_backends(config: object, found) -> tuple[str, str]:
    """GROK-SECOND: per backend, on + binary found ok, off "off", on but missing fail. ``found(cli)`` looks up a
    binary only (a pin or PATH); no CLI starts, no network opens, Grok is not looked up while off."""
    claude = "found" if found("claude") else "missing"
    grok = ("found" if found("grok") else "missing") if layout.grok_from(config) else "off"
    return ("fail" if "missing" in (claude, grok) else "ok"), f"Claude {claude}, Grok {grok}"


def check_commands(config: object) -> tuple[str, str]:
    """SECOND-BRAIN.1: ``brain.commands`` is ``true``, ``false`` or a list of command names."""
    names = layout.commands_from(config)
    if names is None:
        return "fail", "brain.commands is not true or a list of command names, no command runs"
    return "ok", (f"in acceptEdits the Atelier may run {', '.join(names)}" if names else "no command runs")


def check_brain(brain: Path) -> tuple[str, str]:
    """SECOND-BRAIN.1: ``brain.root`` is a folder; else the Atelier runs in the vault."""
    if Path(brain).is_dir():
        return "ok", "the Atelier runs in the brain folder"
    return "fail", "brain folder missing, the Atelier runs in the vault"


def check_root(root: Path) -> tuple[str, str]:
    """The folder and CLAUDE.md, CONTEXT.md are readable; one temp file is written and removed."""
    if not Path(root).is_dir():
        return "fail", "vault folder missing"
    for name in ("CLAUDE.md", "CONTEXT.md"):
        try:
            (Path(root) / name).read_bytes()
        except OSError:
            return "fail", f"{name} unreadable"
    try:
        handle, temp = tempfile.mkstemp(prefix=".selfcheck.", dir=root)
        os.close(handle)
        os.unlink(temp)
    except OSError:
        return "fail", "vault folder not writable"
    return "ok", "readable and writable"


def check_notes(root: Path) -> tuple[str, str]:
    """The newest 200 task notes parse; counts unreadable notes and sync conflict copies."""
    paths = store.tasks(root, NOTES_CAP)
    bad = conflicts = 0
    for path in paths:
        if any(word in path.stem.lower() for word in CONFLICT):
            conflicts += 1
        try:
            store.read(path)
        except (OSError, ValueError):
            bad += 1
    detail = f"{len(paths)} notes, {bad} unreadable, {conflicts} conflict copies"
    return ("fail" if bad or conflicts else "ok"), detail


def check_config(root: Path) -> tuple[str, str]:
    """``.dungeon/vault.json`` is an object with a known ``format``."""
    try:
        data = json.loads((Path(root) / layout.SETTINGS).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return "fail", "vault.json missing or not JSON"
    if not isinstance(data, dict) or data.get("format") != layout.FORMAT:
        return "fail", "vault.json format unknown"
    return "ok", f"format {layout.FORMAT}"
