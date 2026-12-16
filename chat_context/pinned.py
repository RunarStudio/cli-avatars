"""CHAT-CARD.5: the old context pack's pins as pinned notes of the task's index. No Tk.

Each pin a card kept in ``packs.json`` (CONTEXT-PACKS) becomes one document ``@<room>/pinned/<part>/<key>`` of kind
``pinned``: its text as pinned, its pin time kept; the retriever weighs it high and never ages it. ``packs.json``
is only read, so nothing is lost and the flag off finds its pack as before. ``sync`` runs on every build: the same
pins give the same documents (a second run changes nothing), a pin dropped since leaves the index.
"""

from __future__ import annotations

from pathlib import Path

KIND = "pinned"
PREFIX = "pinned/"


def docs(directory: Path | str, card_id: str) -> list[tuple[str, str, float]]:
    """``(name, text, ts)`` per pin of the card, oldest first."""
    import context_packs

    entry = context_packs.load(directory)["tasks"].get(card_id)
    pins = entry["pins"] if entry else []
    return [(f"{PREFIX}{p['part']}/{context_packs.key(p['part'], p['text']).split(':', 1)[1]}", p["text"],
             float(p["ts"])) for p in pins]


def sync(index, room: str, directory: Path | str, card_id: str) -> int:
    """Put the card's pins in ``index`` under ``room`` and drop the ones gone; how many pins."""
    found = docs(directory, card_id)
    for name, text, ts in found:
        index.put(room, name, KIND, text, ts)
    index.prune(room, PREFIX, {name for name, _text, _ts in found})
    return len(found)


def source(path: str) -> str | None:
    """``pinned note · <part>`` for a pinned document's path, else ``None``."""
    rest = path.split("/", 1)[-1] if path.startswith("@") else ""
    parts = rest.split("/")
    return f"pinned note · {parts[1]}" if len(parts) == 3 and parts[0] + "/" == PREFIX else None
