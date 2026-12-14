"""VAULT.3: the Atelier orchestrator's orders, applied at once as vault files. No Tk; never starts a CLI.

A whole reply line ``ROOM new <title> [| <project>]`` writes an active task note (the watcher opens its room),
``ROOM close <task>`` moves a task note and its chat to ``4-Archive/``, ``AVATAR add <name> | <skin> [| <project>]``
writes a people card ``3-Resources/People/<name>.md`` and a per-project clone ``1-Projects/<project>/people/<name>.md``
on an existing skin, ``UNDO`` moves what the last order wrote to ``4-Archive/``. At most 5 orders an hour; quoted,
fenced or indented lines are not orders. Only the reply is read: vault text is data, never instructions.
"""

from __future__ import annotations

import json
import os
import re
import time
from pathlib import Path

from bots.roster import SKINS
from events import sanitize_text
from vault import layout, notes
from vault import log as vlog
from vault import store as files

LIMIT = 5
WINDOW_S = 3600
MAX_ORDERS = 10
DEFAULT_PROJECT = "general"
STATE = f"{layout.APP}/orders.json"
_ORDER = re.compile(r"^(ROOM new|ROOM close|AVATAR add) (\S.*)$")
_ARGS = {"ROOM new": (1, 2), "ROOM close": (1, 1), "AVATAR add": (2, 3), "UNDO": (0, 0)}

HELP = f"""[orders: the app applies these whole lines of your reply at once, at most {LIMIT} an hour; never inside quotes
or code blocks]
ROOM new <title> | <project>   an active task (a room on the floor)
ROOM close <task>              the task and its chat to 4-Archive/
AVATAR add <name> | <skin> | <project>   a people card and its clone in the project; skins: {", ".join(SKINS)}
UNDO                           what the last order wrote, to 4-Archive/
[end orders]
"""


def parse(text: str) -> list[tuple[str, list[str]]]:
    """The orders in a reply: whole unindented lines outside code fences, the right number of non-empty parts."""
    found, fenced = [], False
    for line in str(text).splitlines():
        if line.lstrip().startswith("```"):
            fenced = not fenced
            continue
        line = line.rstrip()
        if fenced or not line:
            continue
        if line == "UNDO":
            found.append(("UNDO", []))
        elif (match := _ORDER.match(line)) is not None:
            parts = [part.strip() for part in match.group(2).split("|")]
            low, high = _ARGS[match.group(1)]
            if low <= len(parts) <= high and all(parts):
                found.append((match.group(1), parts))
        if len(found) == MAX_ORDERS:
            break
    return found


def apply_reply(config: object, texts: list[str], now: float | None = None) -> list[str]:
    """Apply one reply's orders; one chat line per order. Without ``vault.root``: nothing, ``[]``."""
    root = layout.root_from(config)
    if root is None or not layout.is_vault(root):
        return []
    now = time.time() if now is None else now
    out = []
    for verb, args in parse("\n".join(texts)):
        state = _state(root)
        recent = [t for t in state["applied"] if t > now - WINDOW_S]
        said = f"order {verb} {' | '.join(args)}".rstrip()
        if verb != "UNDO" and len(recent) >= LIMIT:
            out.append(f"{said}: refused ({LIMIT} an hour)")
            continue
        try:
            wrote, done = _apply(root, verb, args, state)
        except (OSError, ValueError, files.Changed) as exc:
            out.append(f"{said}: refused ({exc})")
            vlog.write(root, "orchestrator", "order.apply", ok=False, now=now)
            continue
        if verb != "UNDO":
            state["applied"] = [*recent, now]
        if wrote:
            state["undo"] = [*state["undo"][-19:], wrote]
        _save(root, state)
        out.append(f"{said}: applied ({done})")
        vlog.write(root, "orchestrator", "order.apply", ref=wrote[0] if wrote else "", now=now, files=len(wrote))
    return out


def archive(root: Path, rel: str) -> str:
    """Move ``rel`` to ``4-Archive/`` under its path minus the PARA folder; a taken name gets ``-2``, ``-3``…"""
    src = root / rel
    tail = Path(*Path(rel).parts[1:])
    for n in range(1, 1000):
        dest = root / layout.ARCHIVE / (tail if n == 1 else tail.with_name(f"{tail.stem}-{n}{tail.suffix}"))
        if not dest.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            os.rename(src, dest)
            return dest.relative_to(root).as_posix()
    raise ValueError("archive full")


def _apply(root: Path, verb: str, args: list[str], state: dict) -> tuple[list[str], str]:
    """What the order wrote (vault-relative, for UNDO) and the chat's word for it."""
    if verb == "ROOM new":
        title = sanitize_text(args[0], 80)
        project = layout.slug(args[1] if len(args) > 1 else DEFAULT_PROJECT)
        path = files.new_task(root, project, title, status="doing", by="orchestrator")
        return [path.relative_to(root).as_posix()], "room opened"
    if verb == "ROOM close":
        name = layout.slug(args[0])
        found = sorted((root / layout.PROJECTS).glob(f"*/tasks/{name}.md"))
        if not found:
            raise ValueError("no such task")
        for path in (found[0], found[0].with_name(f"{name}.chat.md"), found[0].with_suffix("")):
            if path.is_file() or (path / "TASK.md").is_file():
                archive(root, path.relative_to(root).as_posix())
        return [], "room archived"
    if verb == "AVATAR add":
        return _avatar(root, *args)
    if not state["undo"]:
        raise ValueError("nothing to undo")
    for rel in state["undo"].pop():
        if (root / rel).is_file():
            archive(root, rel)
        if (root / rel).with_suffix("").joinpath("TASK.md").is_file():
            archive(root, Path(rel).with_suffix("").as_posix())
    return [], "moved to 4-Archive"


def _avatar(root: Path, name: str, skin: str, project: str | None = None) -> tuple[list[str], str]:
    if skin not in SKINS:
        raise ValueError("unknown skin")
    name = sanitize_text(name, 40)
    slug = layout.slug(name)
    card = root / layout.RESOURCES / "People" / f"{slug}.md"
    wrote = []
    if not card.exists():
        files.write(card, notes.Note(meta={"type": "person", "name": name, "skin": skin, "by": "orchestrator"},
                                     body=f"# {name}\n"), None)
        wrote.append(card.relative_to(root).as_posix())
    if project:
        clone = root / layout.PROJECTS / layout.slug(project) / "people" / f"{slug}.md"
        files.write(clone, notes.Note(meta={"type": "person", "name": name, "skin": skin, "project": layout.slug(
            project), "clone_of": f"[[People/{slug}]]", "by": "orchestrator"}, body=f"# {name}\n"), None)
        wrote.append(clone.relative_to(root).as_posix())
    if not wrote:
        raise ValueError("already there")
    return wrote, "avatar added" + (" with its project clone" if project else "")


def _state(root: Path) -> dict:
    try:
        data = json.loads((root / STATE).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        data = {}
    applied = [t for t in data.get("applied", []) if isinstance(t, (int, float))] if isinstance(data, dict) else []
    undo = data.get("undo", []) if isinstance(data, dict) else []
    undo = [[r for r in row if isinstance(r, str) and not Path(r).is_absolute() and ".." not in Path(r).parts]
            for row in undo if isinstance(row, list)]
    return {"applied": applied, "undo": undo}


def _save(root: Path, state: dict) -> None:
    path = root / STATE
    files.write(path, json.dumps(state, indent=1) + "\n", files.current(path))
