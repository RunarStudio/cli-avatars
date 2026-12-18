"""MVP.4: what a Wake click does for a task: resume its session or start a new one with a handover. No Tk.

Claude and Cursor: a click flushes the note, then resumes the task's session when one is linked and was woken less
than ``ui.wake_resume_min`` minutes ago (default 40); otherwise, or with Shift, a new session starts from
``handover.md`` (the note, its checklist, the last exchange entries). A linked session whose window is still open is
not started twice. Grok always dispatches a new one. The CLI opens in its own terminal in the task's room folder
(``chat_window.open_console``); the prompt in argv is a fixed line, the handover is the file.

MVP.5: ``Links(root)`` keeps session ↔ task in the vault's link file (``vault.task_links``), shared with the MCP task
verbs: a start, a resume and a click on an open session record the session and its last-active time, so the resume
window holds after a restart. Only the running window (``proc``) stays in memory.

T2767: the handover tells the session to work through the task panel (take, ask and wait, hand over, archive) with
its ids, and gives an exchange.md fallback when it has no MCP; Claude loads the room's MCP config (``wake_mcp``).
"""

from __future__ import annotations

import os
import time
import uuid
from dataclasses import dataclass
from pathlib import Path, PurePosixPath

from cli_avatars.app import wake_mcp
from vault import exchange, store, task_links, task_note

RESUME, NEW, DISPATCH, OPEN, NONE = "resume", "new", "dispatch", "open", "none"
WINDOW_MIN = 40
NAMES = {"claude": "Claude", "cursor": "Cursor", "grok": "Grok"}
HANDOVER = "handover.md"
PROMPT = "Read handover.md in this folder: it is your handover for this task. Continue from there."
RESUME_PROMPT = "Read the latest entries of exchange.md in this folder: the user wrote in the task panel. Continue."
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
    """Session per task and CLI: in the vault's link file with a ``root``, else this run only."""

    def __init__(self, root: Path | str | None = None):
        self.root = Path(root) if root is not None else None
        self._links: dict[tuple[str, str], Link] = {}

    def get(self, rel: str, cli: str) -> Link | None:
        held = self._links.get((rel, cli))
        if self.root is None:
            return held
        row = task_links.get(self.root, rel, cli)
        if row is None:
            return None
        proc = held.proc if held is not None and held.session == row["session"] else None
        return Link(cli, row["session"], row["at"], proc)

    def put(self, rel: str, link: Link) -> None:
        self._links[(rel, link.cli)] = link
        if self.root is not None:
            try:
                task_links.put(self.root, rel, link.cli, link.session, link.at)
            except (OSError, ValueError, store.Changed):
                pass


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


def linked(links: Links, rel: str, now: float, window: float) -> str:
    """The panel's line on the task's linked sessions: resumable, still open, or stale (Wake opens a new one)."""
    out = []
    for cli, name in NAMES.items():
        link = links.get(rel, cli)
        if link is None:
            continue
        age = max(0, int(now - link.at) // 60)
        ago = f"{age} min" if age < 120 else f"{age // 60} h"
        if link.alive():
            out.append(f"{name}: abierto en su ventana")
        elif cli == "grok":
            out.append(f"{name}: último dispatch hace {ago}")
        elif now - link.at < window:
            out.append(f"{name}: chat de hace {ago} · Wake lo reanuda")
        else:
            out.append(f"{name}: chat de hace {ago} (caducado) · Wake abre uno nuevo")
    return " · ".join(out)


def handover(title: str, rel: str, text: str, entries: list[dict], resources: list[str], session: str = "",
             cli: str = "claude", note: str = "") -> str:
    """The new session's first read: how the user follows it (the task panel), what the task is, where it stands."""
    items = task_note.checklist(text)
    note = note or f"../{PurePosixPath(rel).name}"
    lines = [f"# Handover: {title}", "", f"Task note: `{rel}` in the vault (this folder is its room).", ""]
    lines += _loop(rel, session, cli, note) if session else []
    lines += ["## Task note", "", text.strip() or "(empty)", ""]
    if items:
        lines += ["## Closing checklist", ""] + [f"- [{'x' if done else ' '}] {label}" for done, label in items] + [""]
    lines += ["## Latest exchange", ""]
    lines += [f"### {e['at']} · {e['kind']}\n\n{e['text']}\n" for e in entries] or ["(none yet)", ""]
    if resources:
        lines += ["## Resources", ""] + [f"- resources/{name}" for name in resources] + [""]
    lines += [] if session else ["## How to answer", "",
              f"Append your news to `{exchange.NAME}` here as `### <YYYY-MM-DD HH:MM> · novedades` entries. Edit the "
              "task note for the task itself; tick the checklist only when an item is really done.", ""]
    return "\n".join(lines)


def _loop(rel: str, session: str, cli: str, note: str) -> list[str]:
    """T2767: the user follows and answers you in the CLI Avatars task panel, not in this console."""
    ids = f"session `{session}`, task `{rel}`, cli `{cli}`"
    return ["## Work through the task panel", "",
            "The user follows this task in the CLI Avatars task panel, not in this console: what you do, ask or "
            "finish must reach the panel through the cli-avatars MCP task verbs, always with " + ids + ".", "",
            "1. Start: call `task_take` (`tasks_mine` lists the tasks linked to your session).",
            "2. A confirmation, a choice or any answer you need: call `task_ask` with the question (not only a "
            "question in this console). The panel shows it and the task moves to «Te toca». Then call `task_wait` "
            "for the answer the user writes in the panel; call it again while it comes back null.",
            "3. Done, or handing back: call `task_hand_over` with a short summary of what you did and the files you "
            "changed.",
            "4. When the user asks to archive the task (in the note, its data, the exchange or an answer): call "
            "`task_archive`. `task_finish` marks it done when the closing checklist is all ticked.", "",
            "Edit the task note for the task itself; tick the checklist only when an item is really done.", "",
            f"No MCP tools in this session? Do the same in files: append to `{exchange.NAME}` here a "
            "`### <YYYY-MM-DD HH:MM> · novedades` entry with your question or summary, and set `turn: owner` in the "
            f"frontmatter of the task note (`{note}`); to archive, set `status: archived` there. The panel reads "
            "both within seconds.", ""]


def args(cli: str, action: str, link: Link | None, session: str, mcp: bool = False) -> list[str]:
    """The CLI's arguments after its binary: fixed flags, a session id, the fixed prompt. ``mcp``: Claude loads the
    room's MCP config with the task verbs allowed (``wake_mcp``)."""
    tools = ["--mcp-config", wake_mcp.NAME, "--allowedTools", wake_mcp.TOOLS] if mcp and cli == "claude" else []
    if action == RESUME:
        return ["--resume", link.session, *tools, RESUME_PROMPT] if cli == "claude" else ["resume"]
    if cli == "claude":
        return [*tools, "--session-id", session, PROMPT]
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
        links.put(rel, link)
        return Outcome(OPEN, rel, f"{name} is still open on this task, in its own window: your edits are saved.")
    room = task_note.room_dir(note)
    session = link.session if action == RESUME else (new_id or (lambda: str(uuid.uuid4())))()
    try:
        room.mkdir(parents=True, exist_ok=True)
        if action != RESUME:
            text, _stamp = task_note.load(note)
            pack = handover(title, rel, text, exchange.entries(room, ENTRIES), _resources(room), session, cli,
                            Path(os.path.relpath(note, room)).as_posix())
            target = room / HANDOVER
            store.write(target, pack, store.current(target))
        mcp = cli == "claude" and wake_mcp.write(room)
        proc = opener(cli, args(cli, action, link, session, mcp), room)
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
