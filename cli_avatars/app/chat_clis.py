"""CHAT-CTX.1: the composer's CLIs (Claude, Grok, Cursor): names, colours, argv templates, availability. No Tk.

Claude's argv is built into the runner. Grok and Cursor run from an argv template in ``config.json``
(``chat.clis.<name>.argv`` and ``.resume``), checked by the runner's ``check_template``; Cursor and Grok have a default
from their CLI docs (docs/task-chats.md "Per-task sessions", docs/grok-chat.md). Nothing here starts a CLI.
"""

from __future__ import annotations

from pathlib import PurePosixPath, PureWindowsPath
from types import SimpleNamespace

from board.model import CHAT_CLIS

GROK_OFF = ("Grok is off while the vault is on: nothing is sent to it. Settings › Chat › Grok in the Atelier turns it "
            "on, read-only.")
GROK_LOOSE = "Grok's command in config.json lacks --sandbox read-only; the Atelier runs Grok read-only only."


def _tools():
    """The runner's non-launching checks, the way the pane gets them (``chat_window.room_tools``)."""
    from chat_window import room_tools

    return room_tools()

INBOX = "inbox"
NAMES = {"claude": "Claude", "grok": "Grok", "cursor": "Cursor"}
COLORS = {INBOX: "#a8a6c8", "claude": "#e07a4a", "grok": "#7aa7e0", "cursor": "#c8d0e8"}
# From Cursor's CLI docs (parameters, output format); prompt on stdin is assumed, so config may override it.
# HIERARCHY.1: ``--model`` is in those docs; no effort flag is, so ``effort`` stays a piece config may add.
# GROK-CHAT: from xAI's Grok Build docs (headless, sessions, sandbox, enterprise permissions); prompt on stdin is not
# in them, so config may override it. ``new`` names a fresh session with the id the app picks (``-s <uuid>``).
DEFAULTS = {"cursor": {"argv": ["-p", "--output-format", "stream-json", "--mode", "plan"],
                       "resume": ["--resume", "{session}"], "model": ["--model", "{model}"]},
            "grok": {"argv": ["-p", "--output-format", "streaming-json", "--no-auto-update",
                              "--permission-mode", "dontAsk", "--sandbox", "read-only"],
                     "resume": ["-r", "{session}"], "new": ["-s", "{session}"],
                     "model": ["-m", "{model}"], "effort": ["--effort", "{effort}"]}}


def targets() -> tuple[str, ...]:
    """The Run row: Inbox, then every chat CLI."""
    return (INBOX, *CHAT_CLIS)


def template(config: object, cli: str) -> dict | None:
    """The checked argv template for a template CLI; ``None`` for Claude, an unset CLI or a refused template."""
    tools = _tools()
    if cli not in CHAT_CLIS or tools.enabled(cli):
        return None
    chat = config.get("chat") if isinstance(config, dict) else None
    clis = chat.get("clis") if isinstance(chat, dict) else None
    raw = clis.get(cli) if isinstance(clis, dict) and cli in clis else DEFAULTS.get(cli)
    if raw is None:
        return None
    try:
        checked = tools.check_template(raw)
    except tools.rejected:
        return None
    return None if _vault_blocks(config, cli, checked["argv"]) else checked


def _vault_blocks(config: object, cli: str, argv: object) -> str:
    """GROK-SECOND: with the vault on, why Grok may not run: off unless ``vault.grok``, read-only always."""
    from vault import layout

    if cli != "grok" or layout.root_from(config) is None:
        return ""
    if not layout.grok_from(config):
        return GROK_OFF
    argv = list(argv) if isinstance(argv, list) else []
    return "" if ["--sandbox", "read-only"] in [argv[i:i + 2] for i in range(len(argv))] else GROK_LOOSE


def state(directory, config: object, cli: str, resolve) -> SimpleNamespace:
    """Whether ``cli`` can run here: ``enabled`` (a chip Daniel may pick), ``ready`` (binary confirmed), ``why``.

    ``resolve(cli, templated=…)`` is the runner's ``resolve_binary``; it searches PATH and starts nothing.
    """
    from cli_avatars.model.room import load_binary_pin

    tools = _tools()
    name = NAMES[cli]
    templated = not tools.enabled(cli)
    if _vault_blocks(config, cli, None) == GROK_OFF:
        return SimpleNamespace(cli=cli, enabled=False, ready=False, why=GROK_OFF, resolved=None)
    if templated and template(config, cli) is None:
        why = GROK_LOOSE if _vault_blocks(config, cli, None) else (
            f"{name}: no command set. Add chat.clis.{cli}.argv to config.json; Copy context works meanwhile.")
        return SimpleNamespace(cli=cli, enabled=False, ready=False, why=why, resolved=None)
    try:
        if load_binary_pin(directory, cli) is not None:
            return SimpleNamespace(cli=cli, enabled=True, ready=True, why="", resolved=None)
    except OSError:
        pass
    try:
        resolved = resolve(cli, templated=templated)
    except tools.rejected:
        resolved = None
    if resolved is None or not resolved.found:
        how = "Install Grok Build and run grok login" if cli == "grok" else "Install it"
        why = f"{name} CLI not found on PATH. {how}, or use Copy context and paste it in {name}."
        return SimpleNamespace(cli=cli, enabled=False, ready=False, why=why, resolved=None)
    why = f"{name} CLI found: {short_path(resolved.path)}. Click Use this binary to confirm it."
    return SimpleNamespace(cli=cli, enabled=True, ready=False, why=why, resolved=resolved)


def launch(directory, config: object, room: str, cli: str) -> dict:
    """One send's template, the session it resumes and, for a fresh one whose template has a ``new`` piece, the id
    the app names it with (GROK-CHAT: ``grok -s <uuid>``, so resume never waits on the CLI to report it); ``meter``
    wraps the send's line callback to keep its reported model, effort and usage (USAGE.1)."""
    import uuid

    from cli_avatars.app import task_sessions, usage

    argv = template(config, cli)
    session = task_sessions.session(directory, room, cli)
    fresh = str(uuid.uuid4()) if session is None and argv is not None and "new" in argv else None
    return {"template": argv, "session_id": session, "new_session_id": fresh,
            "meter": usage.meter(directory, config, room, cli, argv)}


def short_path(path: str) -> str:
    """The binary's last folders and name, never the home folder: ``…/.local/bin/claude``."""
    parts = (PureWindowsPath(path) if "\\" in path else PurePosixPath(path)).parts
    return "…/" + "/".join(parts[-3:]) if len(parts) > 3 else "/".join(parts)


def copy_text(directory, room: str) -> str:
    """The context a new session would start with, as text for a web or IDE chat: pack, then task; marks nothing."""
    import context_packs
    import sandbox
    from cli_avatars.app import room_log
    from registry import task_chats

    card = task_chats.task_for(directory, room)
    if card is None:
        title, cards = room_log.context(directory, room)
        return _tools().header(title, cards)
    pack = context_packs.block(context_packs.build(directory, card))
    return pack + sandbox.line(directory, room) + task_chats.context(directory, card)
