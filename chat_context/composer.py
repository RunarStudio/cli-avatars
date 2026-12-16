"""CHAT-COMPOSER.3: the composer's key rule and height, pure so they are tested without Tk.

With either redesign flag on (``chat.bubbles``, ``chat.index``) the composer is multiline: Enter (and the keypad's)
sends, Shift+Enter breaks the line, nothing else sends. Off, it is dev's one-line entry: every Enter sends.
"""

from __future__ import annotations

SHIFT = 0x0001
ENTER = ("Return", "KP_Enter")
MIN_ROWS = 2
MAX_ROWS = 6
HINT = "Enter sends  ·  Shift+Enter new line  ·  A CLI starts only on your Enter"
PLACEHOLDER = "Write a message…"


def enabled(config: object) -> bool:
    chat = config.get("chat") if isinstance(config, dict) else None
    return isinstance(chat, dict) and (chat.get("bubbles") is True or chat.get("index") is True)


def action(keysym: str, state: int, multiline: bool) -> str | None:
    """``"send"``, ``"newline"`` or ``None`` (the key types as usual) for one key press."""
    if keysym not in ENTER:
        return None
    return "newline" if multiline and int(state) & SHIFT else "send"


def rows(text: str, multiline: bool) -> int:
    """The box's height in lines: it grows with the text up to ``MAX_ROWS``, then scrolls."""
    if not multiline:
        return 1
    return max(MIN_ROWS, min(MAX_ROWS, text.count("\n") + 1))
