"""CHAT-DIGEST.6: the thread's digest, one whole ``TASK digest:`` line the CLI writes in the turn the user started.

Only a line of its own counts: not inside a code fence, an indented block or a quote. The last one wins. It is cut,
stripped of ANSI and control characters, redacted (``redaction.redact``), absolute paths hashed and ``../`` steps
dropped, and capped; it is data, never run, and never a path. No Tk, no process.
"""

from __future__ import annotations

import re

from chat_context.index import clean
from chat_context.retriever import DIGEST_CAP as CAP
from registry.policy import scrub_paths

PREFIX = "TASK digest:"
RULE = ("Then, as the very last line, the thread so far in one line (goal, what was decided, what is open):\n"
        f"{PREFIX} <one line>\n")
_LINE = re.compile(r"TASK digest:[ \t]*(\S.*)")
_FENCE = re.compile(r"[ \t]*(```|~~~)")
_UP = re.compile(r"\.\.[\\/]")
_ANSI = re.compile(r"\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)?|[@-Z\\-_])")


def parse(texts: list[str]) -> str:
    """The reply's last whole ``TASK digest:`` line, cleaned and capped; ``""`` when there is none."""
    last, fenced = "", False
    for line in "\n".join(texts).splitlines():
        if _FENCE.match(line):
            fenced = not fenced
            continue
        if fenced or line.startswith(("    ", "\t")):
            continue
        match = _LINE.fullmatch(line.strip())
        if match is not None:
            last = match.group(1)
    return tidy(last)


def tidy(text: str) -> str:
    """One line, at most ``CAP`` characters: no ANSI or control characters, secrets redacted, paths made safe."""
    text = scrub_paths(_UP.sub("", clean(_ANSI.sub("", text[:4 * CAP]))))
    return " ".join(text.split())[:CAP].rstrip()
