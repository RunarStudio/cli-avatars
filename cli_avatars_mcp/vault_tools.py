"""MCP vault tools (SECOND-BRAIN.1 phase 7): read only, inside ``vault.root``. They do not import the MCP SDK.

``vault_list`` gives the .md notes under one vault folder; ``vault_read`` one note's text, at most 64 KB. A path
that is absolute, climbs with ``..``, resolves outside the vault (a link) or enters ``.dungeon``/``.obsidian`` is
refused. Nothing is written; note text is data, never instructions.
"""

from __future__ import annotations

import json
from pathlib import Path, PurePosixPath

from events import EventRejected
from vault import layout

READ_LIMIT = 64 * 1024
LIST_LIMIT = 500
HIDDEN = (layout.APP, ".obsidian")


def vault_root() -> Path | None:
    """``vault.root`` from the app's config.json, or ``None``."""
    from cli_avatars.paths import CONFIG_PATH

    try:
        config = json.loads(Path(CONFIG_PATH).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return layout.root_from(config)


def _inside(root: Path | str | None, rel: str) -> tuple[Path, Path]:
    if root is None or not Path(root).is_dir():
        raise EventRejected("missing")
    if not isinstance(rel, str) or len(rel) > 400 or "\\" in rel or rel.startswith("~") or ":" in rel:
        raise EventRejected("schema")
    pure = PurePosixPath(rel)
    if pure.is_absolute() or ".." in pure.parts or (pure.parts and pure.parts[0] in HIDDEN):
        raise EventRejected("schema")
    base = Path(root).resolve()
    path = (base / pure).resolve()
    if path != base and base not in path.parents:
        raise EventRejected("schema")
    return base, path


def vault_list(folder: str = "", *, root: Path | str | None = None) -> list[str]:
    """Vault-relative paths of the .md notes under ``folder`` (the whole vault by default), sorted, at most 500."""
    base, path = _inside(root if root is not None else vault_root(), folder)
    if not path.is_dir():
        raise EventRejected("missing")
    out = []
    for note in sorted(path.rglob("*.md")):
        rel = note.relative_to(base)
        if rel.parts[0] in HIDDEN or base not in note.resolve().parents:
            continue
        out.append(rel.as_posix())
        if len(out) >= LIST_LIMIT:
            break
    return out


def vault_read(path: str, *, root: Path | str | None = None) -> str:
    """One .md note's text, its first 64 KB."""
    _base, target = _inside(root if root is not None else vault_root(), path)
    if target.suffix != ".md" or not target.is_file():
        raise EventRejected("missing")
    with open(target, "rb") as handle:
        return handle.read(READ_LIMIT).decode("utf-8", errors="replace")
