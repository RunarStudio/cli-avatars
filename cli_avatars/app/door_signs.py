"""ORCH.ROOM door signs: each session room's cards and tier chip, read for the room tip (``room_tip``).

Cards are read at most every ``READ_S`` through ``StoreThrottle``.
"""

from __future__ import annotations

from cli_avatars.app.orch_rooms import board_cards, vault_cards
from cli_avatars.app.throttle import StoreThrottle
from vault.layout import root_from

READ_S = 2.0


def signs_for(book) -> "Signs":
    found = getattr(book, "_door_signs", None)
    if found is None:
        found = Signs()
        book._door_signs = found
    return found


def tier_chips(layout: dict | None, config: object, directory=None) -> dict[str, tuple]:
    """Session topic to its tier chip (the throne is main, a simple room a topic), hashable for the photo cache;
    with ``directory`` the label is what the room's CLI reported (USAGE.1)."""
    from cli_avatars.app import tiers, usage

    rows = tiers.table(config)
    out = {}
    for room in (layout or {}).get("rooms") or []:
        if isinstance(room, dict) and room.get("session") and room.get("kind") and not room.get("corridor"):
            tier = "main" if room.get("throne") else "topic"
            chip = tiers.chip(tier, rows)
            if directory is not None:
                chip["label"] = usage.label(usage.record(directory, room["session"]), rows[tier]["cli"])
            out[room["session"]] = tuple((k, tuple(v) if isinstance(v, list) else v) for k, v in chip.items())
    return out


class Signs:
    def __init__(self) -> None:
        self._read = StoreThrottle(READ_S)

    def cards(self, app) -> list:
        directory = getattr(app, "_chat_directory", None)
        if not callable(directory):
            return []
        root = root_from(getattr(app, "config", None))
        try:
            return self._read.get(lambda: board_cards(directory()) + (vault_cards(root) if root else []))
        except Exception:
            return []
