"""T2767: the MCP server a woken Claude session loads, so its task verbs reach the panel. No Tk.

``write(room)`` puts ``.mcp-wake.json`` in the task's room: this app's own Python serving ``cli_avatars_mcp`` from this
checkout, on the app's data folder, so it is the vault the panel shows even when nothing was registered with
``python -m cli_avatars_mcp install``. Claude gets it with ``--mcp-config`` and the task verbs pre-allowed
(``TOOLS``), so a verb call never stops for a console prompt. A frozen build has no module to serve: no file, and the
session uses a registered server or the handover's exchange.md fallback.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from vault import store

NAME = ".mcp-wake.json"
SERVER = "cli-avatars"
VERBS = ("task_take", "task_ask", "task_wait", "task_hand_over", "task_archive", "task_finish")
TOOLS = ",".join(f"mcp__{SERVER}__{verb}" for verb in VERBS)
ROOT = Path(__file__).resolve().parents[2]


def config() -> dict:
    env = {"PYTHONPATH": str(ROOT)}
    if os.environ.get("CLI_AVATARS_DATA_DIR"):
        env["CLI_AVATARS_DATA_DIR"] = os.environ["CLI_AVATARS_DATA_DIR"]
    return {"mcpServers": {SERVER: {"command": sys.executable, "args": ["-m", "cli_avatars_mcp"], "env": env}}}


def write(room: Path | str) -> bool:
    """The room's MCP config for this run; False (nothing written) in a frozen build or when it cannot be written."""
    if getattr(sys, "frozen", False) or not sys.executable:
        return False
    target = Path(room) / NAME
    text = json.dumps(config(), indent=1) + "\n"
    try:
        if target.is_file() and target.read_text(encoding="utf-8") == text:
            return True
        store.write(target, text, store.current(target))
    except (OSError, store.Changed):
        return False
    return True
