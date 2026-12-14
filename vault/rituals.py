"""SECOND-BRAIN.1 phase 7: the PARA rituals as jobs on the phase 6 clock. No Tk, 0 tokens: no ritual starts a CLI.

``morning`` (every 24 h) writes ``Journal/<date>.morning.md``: projects and areas with goal and next step, waiting-on,
habits, the Inbox count. ``weekly`` (every 7 days) writes ``Journal/<date>.weekly.md``: tasks done in the last 7
days, the same projects list, waiting-on, the Inbox count. ``archive`` (every 24 h) moves tasks done more than
``rituals.archive_days`` (7) days ago, with their chat, to ``4-Archive/<project>/tasks/``. Each is
``rituals.<name>`` in config.json (``15m``…``7d`` or ``off``), keeper PC only, like the memory job. A report that
exists is never rewritten, so a 2nd run the same day changes 0 bytes. The Inbox is filed only by your action.
"""

from __future__ import annotations

import os
import time
from pathlib import Path

from vault import layout, memjob, para, store

DEFAULTS = {"morning": 86400, "weekly": 7 * 86400, "archive": 86400}
TITLES = {"morning": "Morning report", "weekly": "Weekly review", "archive": "Archive done tasks"}
AFTER_DAYS = 7


def _section(config: object) -> dict:
    raw = config.get("rituals") if isinstance(config, dict) else None
    return raw if isinstance(raw, dict) else {}


def every(config: object, name: str) -> int | None:
    """Seconds between runs, ``None`` for ``off``; a bad value gives the default."""
    raw = _section(config).get(name)
    if raw == "off":
        return None
    return memjob._seconds(raw) or DEFAULTS[name]


def after_days(config: object) -> int:
    raw = _section(config).get("archive_days")
    return raw if isinstance(raw, int) and not isinstance(raw, bool) and 1 <= raw <= 3650 else AFTER_DAYS


def register(clock, config, root: Path | str) -> None:
    """The three rituals on ``clock``; ``config`` is a dict or a function giving the live one."""
    live = config if callable(config) else (lambda: config)
    mine = lambda: memjob.keeper(live(), root, clock.pc)  # noqa: E731
    runs = {"morning": lambda now: morning(root, now), "weekly": lambda now: weekly(root, now),
            "archive": lambda now: archive(root, now, after_days(live()))}
    for name, run in runs.items():
        clock.add(name, lambda n=name: every(live(), n) if mine() else None, run, allowed=mine)


def _day(now: float) -> str:
    return time.strftime("%Y-%m-%d", time.localtime(now))


def _write(root: Path, name: str, text: str) -> dict:
    """``Journal/<name>.md`` only when it does not exist yet."""
    path = Path(root) / layout.JOURNAL / f"{name}.md"
    if path.exists():
        return {"written": 0}
    store.write(path, text, None)
    return {"written": 1}


def _projects(root: Path) -> list[str]:
    rows = para.areas(root)
    return [f"- {r['name']} ({r['kind']}) · goal: {r['goal'] or '—'} · next: {r['next'] or '—'}" for r in rows] \
        or ["- none yet"]


def _waiting(root: Path) -> list[str]:
    return [f"- {r['title']} · waiting on {r['waiting']} ([[{r['ref'][:-3]}]])" for r in para.waiting(root)] \
        or ["- nothing"]


def morning(root: Path | str, now: float) -> dict:
    root, day = Path(root), _day(now)
    lines = [f"# Morning report · {day}", "", "## Projects and areas", *_projects(root), "", "## Waiting on",
             *_waiting(root), "", "## Habits", *(para.habits(root) or ["- none set"]), "", "## Inbox",
             f"Inbox: {len(para.inbox(root))} to file", ""]
    return _write(root, f"{day}.morning", "\n".join(lines))


def _done_on(path: Path, meta: dict) -> str:
    """The day a done task was last updated: ``updated`` frontmatter, else the file's time."""
    raw = meta.get("updated")
    if isinstance(raw, str) and len(raw) >= 10 and raw[4] == "-":
        return raw[:10]
    return _day(path.stat().st_mtime)


def _done(root: Path) -> list[tuple[Path, dict, str]]:
    out = []
    for part in (layout.PROJECTS, layout.AREAS):
        for folder in sorted(p for p in (root / part).glob("*") if p.is_dir()):
            out += [(p, m, _done_on(p, m)) for p, m in para.tasks(folder) if m.get("status") == "done"]
    return out


def weekly(root: Path | str, now: float) -> dict:
    root, day, since = Path(root), _day(now), _day(now - 7 * 86400)
    done = [f"- {m.get('title') or p.stem} ({p.parent.parent.name}, {when})" for p, m, when in _done(root)
            if when > since]
    lines = [f"# Weekly review · {day}", "", "## Done this week", *(done or ["- nothing"]), "",
             "## Projects and areas", *_projects(root), "", "## Waiting on", *_waiting(root), "",
             f"Inbox: {len(para.inbox(root))}", ""]
    return {**_write(root, f"{day}.weekly", "\n".join(lines)), "done": len(done)}


def archive(root: Path | str, now: float, days: int = AFTER_DAYS) -> dict:
    """Move tasks done ``days`` or more ago (and their chat or room folder) to ``4-Archive/<project>/tasks/``."""
    root, cutoff, moved = Path(root), _day(now - days * 86400), 0
    for path, _meta, when in _done(root):
        if when > cutoff:
            continue
        target = root / layout.ARCHIVE / path.parent.parent.name / "tasks"
        if (target / path.name).exists():
            continue
        target.mkdir(parents=True, exist_ok=True)
        chat, room = path.with_name(path.stem + ".chat.md"), path.with_suffix("")
        if chat.is_file() and not (target / chat.name).exists():
            os.replace(chat, target / chat.name)
        if (room / "TASK.md").is_file() and not (target / room.name).exists():
            os.replace(room, target / room.name)
        os.replace(path, target / path.name)
        moved += 1
    return {"moved": moved}
