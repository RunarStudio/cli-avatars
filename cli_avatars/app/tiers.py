"""HIERARCHY.1: four chat tiers, each with its own CLI, model and effort. No Tk.

main (the throne) plans and delegates to topic orchestrators (simple rooms), which hand tasks to task chats, which
send quick narrow jobs to subagents. ``config.json`` ``chat.tiers.<tier>`` = ``{cli, model, effort}`` edits a tier;
a bad value keeps the default. A launch takes the tier of the room it starts in; its model and effort go into the
argv only when the launch runs the tier's CLI (Claude's flags are built in, the others' come from their template
pieces, ``chat_clis``). A fresh session gets the tier's role text on stdin. Nothing here starts a process.
GROK-ORCH.1: ``orchestrator.main`` (Settings, default Grok) picks the main tier's CLI; off Claude, the main tier sends
no model or effort unless ``chat.tiers.main`` names one; a Claude model name there waits for Claude.
"""

from __future__ import annotations

import json
import re
import time
from pathlib import Path

from board.model import CHAT_CLIS

TIERS = ("main", "topic", "task", "subagent")
# MODELFIX: no default model, so Claude runs on the model the user set in their own Claude Code.
DEFAULTS = {
    "main": {"cli": "claude", "model": "", "effort": "high"},
    "topic": {"cli": "claude", "model": "", "effort": "high"},
    "task": {"cli": "claude", "model": "", "effort": "medium"},
    "subagent": {"cli": "claude", "model": "", "effort": "low"},
}
NAMES = {"main": "Main orchestrator", "topic": "Topic orchestrator", "task": "Task chat", "subagent": "Subagent"}
WHERE = {"main": "throne room", "topic": "simple room", "task": "on a card", "subagent": "in a task chat"}
DOES = {
    "main": "plans, splits into topics, delegates; never does the work",
    "topic": "turns its topic into tasks and hands each to a task chat",
    "task": "does one task; sends quick lookups to subagents",
    "subagent": "one narrow job, fast and cheap, then reports back",
}
EFFORTS = ("low", "medium", "high", "xhigh", "max")  # claude --help; the runner checks again
VALUE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$")
ROLE_HEAD = "[cli-avatars role: fixed text from the app]"
ROLE_END = "[end role]"
_ROLE = {
    "main": "You are the main orchestrator, on the throne. Plan the work, split it into topics and delegate: topic "
            "orchestrators ({topic}) run each topic, task chats ({task}) do the tasks. Never do the work yourself; "
            "keep the plan, decide, and check what comes back.",
    "topic": "You are a topic orchestrator for this room. Turn the topic into task cards and hand them to task "
             "chats ({task}), one each; report up to the main orchestrator. Do not do the tasks yourself.",
    "task": "You are a task chat: do this one task, well. Send quick lookups, searches and routine checks to subagents "
            "on {subagent}; report the result to your topic orchestrator.",
    "subagent": "You are a subagent: do one quick, narrow job and report back to your task chat.",
}
GLYPHS = {
    "main": ("crown", "#ffcf4a", ("1.1.1.1", "1111111", "1101011", "1111111", ".11111.")),
    "topic": ("banner", "#d0485e", ("1111111", "1111111", "1101011", "1111111", "11...11")),
    "task": ("scroll", "#d8c8a0", (".11111.", "1100001", ".10110.", ".10001.", ".11111.")),
    "subagent": ("spark", "#7fe0ff", ("...1...", ".1.1.1.", "..111..", ".1.1.1.", "...1...")),
}


MAIN_DEFAULT = "grok"
ATELIER = "atelier"
ATELIER_MODEL = "sonnet"
NAMES_CLI = {"claude": "Claude", "grok": "Grok", "cursor": "Cursor"}
MODELS = {"claude": ("fable", "opus", "sonnet", "haiku")}
REFUSED = re.compile(r"issue with the selected model|may not have access to it|is not available on your")


def _own(config: object, tier: str) -> dict:
    chat = config.get("chat") if isinstance(config, dict) else None
    raw = chat.get("tiers") if isinstance(chat, dict) else None
    return raw[tier] if isinstance(raw, dict) and isinstance(raw.get(tier), dict) else {}


def main_cli(config: object) -> str:
    """The main orchestrator's CLI: ``orchestrator.main``, else an older ``chat.tiers.main.cli``, else Grok."""
    raw = config.get("orchestrator") if isinstance(config, dict) else None
    picked = raw.get("main") if isinstance(raw, dict) else None
    if picked in CHAT_CLIS:
        return picked
    older = _own(config, "main").get("cli")
    return older if older in CHAT_CLIS else MAIN_DEFAULT


def save_main(path, cli: str) -> bool:
    """Settings: write ``orchestrator.main`` into config.json, keeping every other key."""
    from cli_avatars.app.config_file import save_config_with

    if cli not in CHAT_CLIS:
        return False
    return save_config_with(path, lambda data: {**data, "orchestrator": {
        **(data.get("orchestrator") if isinstance(data.get("orchestrator"), dict) else {}), "main": cli}})


def models(cli: str) -> tuple[str, ...]:
    """The model picker's suggestions for a CLI; any other name is free text checked by ``VALUE``."""
    return MODELS.get(cli, ())


def with_tier(config: object, tier: str, model: str | None = None, effort: str | None = None) -> dict:
    """``config`` with ``chat.tiers.<tier>`` model and effort set (model ``""``: effort only); both ``None`` drops
    them (Reset to default)."""
    data = dict(config) if isinstance(config, dict) else {}
    chat = dict(data["chat"]) if isinstance(data.get("chat"), dict) else {}
    rows = dict(chat["tiers"]) if isinstance(chat.get("tiers"), dict) else {}
    own = {k: v for k, v in _own(data, tier).items() if k not in ("model", "effort")}
    if model is not None:
        own.update({"model": model, "effort": effort} if model else {"effort": effort})
    if own:
        rows[tier] = own
    else:
        rows.pop(tier, None)
    return {**data, "chat": {**chat, "tiers": rows}}


def valid(tier: str, model: object, effort: object) -> bool:
    """A tier, a model name ``VALUE`` accepts (``""``: the CLI's own model) and an effort from ``EFFORTS``."""
    return tier in TIERS and isinstance(model, str) and (model == "" or bool(VALUE.match(model))) and effort in EFFORTS


def save_tier(path, tier: str, model: str, effort: str) -> bool:
    """Settings: write ``chat.tiers.<tier>`` model and effort into config.json, keeping every other key."""
    from cli_avatars.app.config_file import save_config_with

    if not valid(tier, model, effort):
        return False
    return save_config_with(path, lambda data: with_tier(data, tier, model, effort))


def reset_tier(path, tier: str) -> bool:
    """Settings: drop the tier's model and effort from config.json, so it takes the default again."""
    from cli_avatars.app.config_file import save_config_with

    return tier in TIERS and save_config_with(path, lambda data: with_tier(data, tier))


def sample(tier: str, rows: dict) -> str:
    """``Main orchestrator: claude opus, medium effort``."""
    row = rows[tier]
    return f"{NAMES[tier]}: " + (f"{row['cli']} {describe(row)}" if row["model"] else describe(row))


def table(config: object) -> dict[str, dict[str, str]]:
    """Every tier's ``{cli, model, effort}``: the defaults, edited by ``chat.tiers``; a bad value keeps its default."""
    out = {}
    for tier in TIERS:
        own = _own(config, tier)
        row = dict(DEFAULTS[tier])
        if own.get("cli") in CHAT_CLIS:
            row["cli"] = own["cli"]
        if tier == "main":
            row["cli"] = main_cli(config)
            if row["cli"] != DEFAULTS["main"]["cli"]:
                row["model"] = row["effort"] = ""
        for name in ("model", "effort"):
            if isinstance(own.get(name), str) and VALUE.match(own[name]):
                row[name] = own[name]
        if tier == "main" and row["cli"] != "claude" and row["model"] in MODELS["claude"]:
            row["model"] = ""  # a Claude name off Claude: the CLI picks; config.json keeps it for Claude
        if row["cli"] == "claude" and row["effort"] not in EFFORTS:
            row["effort"] = DEFAULTS[tier]["effort"]
        out[tier] = row
    return out


def tier_of(directory: Path | str, room: str) -> str:
    """The tier of a launch from ``room``: a task chat, the main session's throne room, else a topic room."""
    from registry import task_chats

    if task_chats.task_for(directory, room) is not None:
        return "task"
    return "main" if room and room == main_sid(directory) else "topic"


def opening_cli(directory: Path | str, config: object, topic: str, room) -> str:
    """The CLI a chat opens on: in the throne room's topic the main orchestrator first, then Claude; ``""`` for none."""
    first = (main_cli(config), "claude") if topic and topic == main_sid(directory) else ("claude",)
    return next((c for c in first if room is not None and c in room.participants), "")


def main_sid(directory: Path | str) -> str:
    """The open main session's topic, from ``ui/session_rooms.json``; ``""`` when there is none."""
    try:
        raw = json.loads((Path(directory) / "ui" / "session_rooms.json").read_text(encoding="utf-8"))
        rows = raw.get("sessions") if isinstance(raw, dict) else None
    except (OSError, ValueError):
        return ""
    found = next((r.get("sid") for r in rows or () if isinstance(r, dict) and r.get("kind") == "main"), "")
    return found if isinstance(found, str) else ""


def atelier_row(config: object) -> dict:
    """VAULT.1: the Atelier's orchestrator: Claude, ``vault.model`` (default Sonnet) and ``vault.effort``."""
    raw = config.get("vault") if isinstance(config, dict) else None
    raw = raw if isinstance(raw, dict) else {}
    model, effort = raw.get("model"), raw.get("effort")
    return {"cli": "claude", "model": model if isinstance(model, str) and VALUE.match(model) else ATELIER_MODEL,
            "effort": effort if effort in EFFORTS else "medium"}


def vault_root(config: object):
    """``vault.root`` when the vault is on, else ``None``."""
    from vault import layout

    return layout.root_from(config)


def atelier_dir(config: object):
    """SECOND-BRAIN.1: the Atelier's folder: ``brain.root`` when it is a folder, else ``vault.root``."""
    from vault import layout

    brain = layout.brain_from(config)
    return brain if brain is not None and brain.is_dir() else vault_root(config)


def _atelier(config: object, cli: str, fresh: bool) -> dict:
    """A launch from the Atelier: the main tier on ``atelier_row``, the vault's ICM context (with the brain's folder
    map) before the role, the day's journal that keeps the chat as .md, and Claude's ``brain.commands``."""
    from vault import context, layout, orders

    root, row, folder = vault_root(config), atelier_row(config), atelier_dir(config)
    own = cli == row["cli"]
    rows = {**table(config), "main": row}
    return {"tier": "main", "model": row["model"] if own else None, "effort": row["effort"] if own else None,
            "role": context.build(root, brain=folder if folder != root else None) + orders.HELP
            + (role("main", rows) if fresh else ""),
            "journal": str(layout.journal(root, time.strftime("%Y-%m-%d"))),
            "commands": list(layout.commands_from(config) or ()) if cli == "claude" else []}


def launch(directory: Path | str, config: object, room: str, cli: str, fresh: bool) -> dict:
    """What a launch adds to its request: ``tier``, ``model`` and ``effort`` (``None`` off the tier's CLI), ``role``;
    the Atelier's adds ``journal`` (VAULT.1) and ``commands`` (SECOND-BRAIN.1)."""
    if room == ATELIER and vault_root(config) is not None:
        return _atelier(config, cli, fresh)
    tier = tier_of(directory, room)
    rows = table(config)
    own = rows[tier]["cli"] == cli
    fields = {"tier": tier, "model": (rows[tier]["model"] or None) if own else None,
              "effort": (rows[tier]["effort"] or None) if own else None, "role": role(tier, rows) if fresh else ""}
    return _room(config, room, fields, fresh)


def room_dir(config: object, room: str):
    """DUNGEON-MAP.4: the folder of vault task room ``task:<slug>``, made on demand; ``None`` for any other room."""
    from vault import room_folder

    root = vault_root(config)
    note = room_folder.find(root, room[len("task:"):]) if root is not None and room.startswith("task:") else None
    try:
        return room_folder.ensure(note) if note is not None else None
    except OSError:
        return None


def _room(config: object, room: str, fields: dict, fresh: bool) -> dict:
    """A vault task room's launch keeps its thread in the room's ``chat.md``; a fresh one reads the folder first."""
    from vault import room_folder

    folder = room_dir(config, room)
    if folder is None:
        return fields
    head = room_folder.block(folder) if fresh else ""
    return {**fields, "role": head + fields["role"], "journal": str(folder / room_folder.CHAT),
            "vault": str(vault_root(config))}


def _log_at(request, path) -> tuple[Path, str]:
    """The vault a journal belongs to and its path there, for the vault log."""
    root = Path(getattr(request, "vault", None) or Path(path).parents[1])
    path = Path(path)
    return root, path.relative_to(root).as_posix() if path.is_relative_to(root) else f"Journal/{path.name}"


def role(tier: str, rows: dict) -> str:
    """The tier's fixed role text, naming who it delegates to and on which model."""
    names = {t: describe(rows[t]) for t in TIERS}
    return f"{ROLE_HEAD}\n{_ROLE[tier].format(**names)}\n{ROLE_END}\n"


def describe(row: dict) -> str:
    """``fable, high effort``; a tier with no model set says its CLI picks."""
    if not row["model"]:
        return f"{row['cli']}'s own model" + (f", {row['effort']} effort" if row["effort"] else "")
    return f"{row['model']}, {row['effort']} effort" if row["effort"] else row["model"]


def chip(tier: str, rows: dict) -> dict:
    """The tier chip: glyph name, colour, pixel rows and ``MODEL · EFFORT`` (the CLI when no model is set)."""
    glyph, color, pixels = GLYPHS[tier]
    row = rows[tier]
    label = " · ".join(x for x in (row["model"] or row["cli"], row["effort"]) if x).upper()
    return {"tier": tier, "glyph": glyph, "color": color, "rows": list(pixels), "label": label}


def room_chip(directory: Path | str, config: object, room: str) -> dict:
    """The chip of the tier a launch from ``room`` takes, labelled with what its CLI last reported (USAGE.1)."""
    from cli_avatars.app import usage

    rows, tier = table(config), tier_of(directory, room)
    return {**chip(tier, rows), "label": usage.label(usage.record(directory, room), rows[tier]["cli"])}


def phone(directory: Path | str, config: object) -> dict:
    """The phone's read-only view: is the main orchestrator open, every tier's chip, CLI and job, each room's
    reported ``MODEL · EFFORT`` and the usage list (USAGE.1)."""
    from cli_avatars.app import usage

    rows = table(config)
    reported = {r["name"]: usage.label(r) for r in sorted(usage.session_rows(directory), key=lambda r: r["updated"])}
    return {"main": bool(main_sid(directory)),
            "tiers": [{**chip(t, rows), "name": NAMES[t], "cli": rows[t]["cli"], "does": DOES[t]} for t in TIERS],
            "rooms": reported, "usage": usage.phone(directory, config)}


def refused(tier: str, model: str) -> str:
    """The chat line when Claude turns down the model saved for ``tier``."""
    return (f"Claude refused the {NAMES[tier]} model \u201c{model}\u201d (not on your plan, or not a model name). "
            f"Settings \u203a Chat \u203a Chat tiers \u203a {NAMES[tier]}: Reset to default runs it on your own "
            "Claude model.")


def watch(request, prompt: str = ""):
    """``request.on_line``, plus one ``refused`` line when Claude turns down the model this launch sent; an Atelier
    launch also keeps the prompt and the reply in its journal .md (VAULT.1)."""
    on_line = journal(request, prompt)
    model = getattr(request, "model", None)
    if on_line is None or not model or request.cli != "claude" or getattr(request, "tier", None) not in TIERS:
        return on_line
    told = []

    def line(text: str) -> None:
        on_line(text)
        if not told and _refusal(text):
            told.append(True)
            on_line(json.dumps({"type": "assistant", "message": {"content": [
                {"type": "text", "text": refused(request.tier, model)}]}}))

    return line


def journal(request, prompt: str):
    """``request.on_line``, plus the prompt now and the reply's text at its result line in ``request.journal``."""
    on_line, path = getattr(request, "on_line", None), getattr(request, "journal", None)
    if not path or on_line is None:
        return on_line
    from chat_context.store import ChatStore, Entry
    from cli_avatars.model.room_stream import RESULT, TEXT, parse_line
    from vault import log as vlog

    def keep(who: str, text: str) -> None:
        try:
            ChatStore.md(path).append(Entry(who=who, role="owner" if who == "You" else "cli", text=text,
                                            cli="" if who == "You" else request.cli))
        except OSError:
            pass
        # SECOND-BRAIN.1 phase 6: one log line per send and reply, the journal's name and a size, never the text
        root, ref = _log_at(request, path)
        vlog.write(root, "you" if who == "You" else request.cli, "chat.send" if who == "You" else "chat.reply",
                   ref=ref, chars=len(text))

    keep("You", prompt)
    said: list[str] = []
    grok = _grok_items() if request.cli == "grok" else None

    def line(text: str) -> None:
        on_line(text)
        for kind, value in grok(text) if grok else ((i.kind, i.text) for i in parse_line(text)):
            if kind == TEXT:
                said.append(value)
            elif kind == RESULT:
                keep(NAMES_CLI.get(request.cli, request.cli), "\n".join(said) if grok else "\n\n".join(said) or value)
                said.clear()

    return line


def ended(request):
    """``request.on_done``, plus one error line in an Atelier journal and the vault log when the run did not end ok."""
    on_done = getattr(request, "on_done", None)
    if not getattr(request, "journal", None):
        return on_done

    def done(result) -> None:
        if result.outcome != "ok":
            failed(request, result.outcome)
        if on_done is not None:
            on_done(result)

    return done


def failed(request, why: str) -> None:
    """SECOND-BRAIN.1 phase 8 (L4): one ``App`` line in the Atelier journal and one ``error`` line in the vault log."""
    path = getattr(request, "journal", None)
    if not path:
        return
    from chat_context.store import ChatStore, Entry
    from vault import log as vlog

    try:
        ChatStore.md(path).append(Entry(who="App", role="app",
                                        text=f"The {NAMES_CLI.get(request.cli, request.cli)} run ended: {why}."))
    except OSError:
        pass
    root, ref = _log_at(request, path)
    vlog.write(root, "app", "error", ref=ref, ok=False)


def _grok_items():
    """GROK-SECOND: Grok's streaming-json lines as ``(TEXT, line)`` and ``(RESULT, "")`` items, via ``GrokTurn``."""
    from cli_avatars.app.grok_stream import GrokTurn
    from cli_avatars.model.room_stream import RESULT, TEXT

    turn = GrokTurn("grok", "journal")

    def items(text: str) -> list[tuple[str, str]]:
        return [(TEXT, m.text) if m.icon == "speech" else (RESULT, "") for m in turn.feed(text)
                if m.icon == "speech" or m.text.startswith("result:")]

    return items


def reply(window, room: str, texts: list[str], outcome: str) -> list[str]:
    """The chat lines a finished turn's actions give: the Atelier's orders with a vault on (VAULT.3, only on ``ok``),
    else the room's ``TASK`` lines."""
    from registry import task_chats

    config = window._config()
    if room == ATELIER and vault_root(config) is not None:
        from vault import orders

        return orders.apply_reply(config, texts) if outcome == "ok" else []
    return task_chats.apply_reply(window.directory(), room, texts, outcome)


def _refusal(text: str) -> bool:
    try:
        obj = json.loads(text)
    except (TypeError, ValueError, RecursionError):
        return False
    if not isinstance(obj, dict):
        return False
    return obj.get("error") == "model_not_found" or (
        obj.get("type") == "result" and obj.get("is_error") is True and bool(REFUSED.search(str(obj.get("result")))))
