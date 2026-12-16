"""CHAT-COMPOSER.3: what a sent message carried, as the «using: …» line and its read-only detail. Pure, no Tk.

The line names each source once (the task header as ``TASK.md``, the digest as ``thread digest``, chat entries as
``N earlier messages``); the detail lists every piece with its source, kind, matched terms and size. Text is redacted
and capped; it is data, never run.
"""

from __future__ import annotations

from chat_context import pinned
from redaction import redact

CAP = 120
TEXT_CAP = 600


def _clean(text: object) -> str:
    return redact(str(text))[:CAP]


def _source(path: str) -> str:
    """Relative to the task room: ``tasks/<slug>/resources/x.md`` → ``resources/x.md``; app data ``@<room>/notes`` →
    ``notes``."""
    if path.startswith("@"):
        return path.split("/", 1)[-1]
    parts = path.split("/")
    return "/".join(parts[2:]) if len(parts) > 2 and parts[0] == "tasks" else path


def summary(found: dict) -> dict:
    """``line`` (labels in order), ``items`` (source, label, kind, terms, chars; CHAT-DIGEST.6: the digest's ``text``),
    ``chars``, ``budget``, ``skipped``, ``fts``."""
    items = [{"source": _clean(fixed["source"]), "label": _clean(fixed["label"]), "kind": fixed["kind"],
              "terms": [], "chars": int(fixed["chars"]),
              **({"text": redact(str(fixed["text"]))[:TEXT_CAP]} if fixed.get("text") else {})}
             for fixed in found.get("fixed", [])]
    for item in found.get("items", []):
        source = pinned.source(item["path"]) or _source(item["path"])
        label = {"chat": "earlier messages", pinned.KIND: "pinned notes"}.get(item["kind"]) or source.rsplit("/", 1)[-1]
        items.append({"source": _clean(source), "label": _clean(label), "kind": str(item["kind"]),
                      "terms": [_clean(t) for t in item.get("terms", [])], "chars": int(item["chars"])})
    line: list[str] = []
    chats = sum(item["kind"] == "chat" for item in items)
    for item in items:
        if item["kind"] == "chat":
            label = f"{chats} earlier message{'s' if chats != 1 else ''}"
        else:
            label = item["label"]
        if label not in line:
            line.append(label)
    skipped = int(found.get("skipped", 0))
    if skipped and not found.get("items"):
        line.append(f"nothing new · {skipped} already sent")
    return {"line": line, "items": items, "chars": int(found.get("chars", 0)), "budget": int(found.get("budget", 0)),
            "skipped": skipped, "fts": bool(found.get("fts"))}
