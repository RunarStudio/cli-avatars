"""MVP.4: what a Wake click does for a task: resume its session or start a new one with a handover. No Tk.

Claude and Cursor: a click flushes the note, then resumes the task's session when one is linked and was woken less
than ``ui.wake_resume_min`` minutes ago (default 40); otherwise, or with Shift, a new session starts from
``handover.md`` (the note, its checklist, the last exchange entries). A linked session whose window is still open is
not started twice. Grok always dispatches a new one. The CLI opens in its own terminal in the task's room folder
(``chat_window.open_console``); the prompt in argv is a fixed line, the handover is the file.

``Links`` keeps session ↔ task in memory only: MCP verbs and keeping links across a restart are the next increment.
"""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass
from pathlib import Path

from vault import exchange, store, task_note

RESUME, NEW, DISPATCH, OPEN, NONE = "resume", "new", "dispatch", "open", "none"
WINDOW_MIN = 40
NAMES = {"claude": "Claude", "cursor": "Cursor", "grok": "Grok"}
HANDOVER = "handover.md"
PROMPT = "Read handover.md in this folder: it is your handover for this task. Continue from there."
ENTRIES = 8


@dataclass
class Link:
    cli: str
    session: str
    at: float
    proc: object = None

    def alive(self) -> bool:
        try:
            return self.proc is not None and self.proc.poll() is None
        except Exception:
            return False


class Links:
    """Session per task and CLI, this run only."""

    def __init__(self):
        self._links: dict[tuple[str, str], Link] = {}

    def get(self, rel: str, cli: str) -> Link | None:
        return self._links.get((rel, cli))

    def put(self, rel: str, link: Link) -> None:
        self._links[(rel, link.cli)] = link


@dataclass(frozen=True)
class Outcome:
    action: str
    rel: str
    notice: str = ""


def window_s(config: object) -> float:
    """``ui.wake_resume_min`` (1–1440) in seconds, else 40 minutes."""
    ui = config.get("ui") if isinstance(config, dict) else None
    raw = ui.get("wake_resume_min") if isinstance(ui, dict) else None
    ok = isinstance(raw, (int, float)) and not isinstance(raw, bool) and 1 <= raw <= 1440
    return float(raw if ok else WINDOW_MIN) * 60.0


def decide(cli: str, link: Link | None, now: float, shift: bool, window: float) -> str:
    if cli == "grok":
        return DISPATCH
    if shift or link is None or now - link.at >= window:
        return NEW
    return RESUME


def handover(title: str, rel: str, text: str, entries: list[dict], resources: list[str]) -> str:
    """The new session's first read: what the task is, where it stands, how to answer."""
    items = task_note.checklist(text)
    lines = [f"# Handover: {title}", "", f"Task note: `{rel}` in the vault (this folder is its room).", "",
             "## Task note", "", text.strip() or "(empty)", ""]
    if items:
        lines += ["## Closing checklist", ""] + [f"- [{'x' if done else ' '}] {label}" for done, label in items] + [""]
    lines += ["## Latest exchange", ""]
    lines += [f"### {e['at']} · {e['kind']}\n\n{e['text']}\n" for e in entries] or ["(none yet)", ""]
    if resources:
        lines += ["## Resources", ""] + [f"- resources/{name}" for name in resources] + [""]
    lines += ["## How to answer", "",
              f"Append your news to `{exchange.NAME}` here as `### <YYYY-MM-DD HH:MM> · novedades` entries. Edit the "
              "task note for the task itself; tick the checklist only when an item is really done.", ""]
    return "\n".join(lines)


def args(cli: str, action: str, link: Link | None, session: str) -> list[str]:
    """The CLI's arguments after its binary: fixed flags, a session id, the fixed prompt."""
    if action == RESUME:
        return ["--resume", link.session] if cli == "claude" else ["resume"]
    if cli == "claude":
        return ["--session-id", session, PROMPT]
    if cli == "grok":
        return ["-s", session, PROMPT]
    return [PROMPT]


def wake(cli: str, *, rel: str, title: str, note: Path, links: Links, now: float | None = None, shift: bool = False,
         window_s: float = WINDOW_MIN * 60.0, opener, flush=None, new_id=None) -> Outcome:
    """One Wake click. ``opener(cli, args, cwd)`` starts the CLI (``chat_window.open_console``) and may raise."""
    now = time.time() if now is None else now
    name = NAMES.get(cli, cli)
    if flush is not None and flush() == "conflict":
        return Outcome(NONE, rel, "The note changed on disk: pick Reload or Overwrite first.")
    link = links.get(rel, cli)
    action = decide(cli, link, now, shift, window_s)
    if action == RESUME and link.alive():
        link.at = now
        return Outcome(OPEN, rel, f"{name} is still open on this task, in its own window: your edits are saved.")
    room = task_note.room_dir(note)
    session = link.session if action == RESUME else (new_id or (lambda: str(uuid.uuid4())))()
    try:
        room.mkdir(parents=True, exist_ok=True)
        if action != RESUME:
            text, _stamp = task_note.load(note)
            pack = handover(title, rel, text, exchange.entries(room, ENTRIES), _resources(room))
            target = room / HANDOVER
            store.write(target, pack, store.current(target))
        proc = opener(cli, args(cli, action, link, session), room)
    except Exception as exc:
        reason = str(exc) or type(exc).__name__
        return Outcome(NONE, rel, f"{name} could not start ({reason}). Is its CLI installed and on PATH?")
    links.put(rel, Link(cli, session, now, proc))
    return Outcome(action, rel)


def _resources(room: Path) -> list[str]:
    try:
        return sorted(p.name for p in (room / "resources").iterdir() if p.is_file() and not p.name.startswith("."))
    except OSError:
        return []
