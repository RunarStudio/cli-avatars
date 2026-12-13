"""REPOS.1 on the Dungeon floor: which rooms have agents working in one of the listed repos (the room tip says so)."""

from __future__ import annotations

import repos


def badge_rooms(seen: dict, folders: dict, room_of) -> dict[str, list[str]]:
    """Room name to the folder names of the repos its agents are in. Subagents stand with their parent."""
    out: dict[str, set[str]] = {}
    for slug, rows in seen.items():
        folder = folders.get(slug)
        if not folder:
            continue
        for user, _since in rows:
            room = room_of(user.aid) if user.role != repos.SUBAGENT else None
            if room:
                out.setdefault(room, set()).add(folder)
    return {room: sorted(names) for room, names in out.items()}

