"""MVP.3: the single window's Dungeon: a room per open vault task, grouped by PARA project or area. No Tk.

``read`` takes the tasks column's own list (``mvp_tasks.load_tasks``, closed ones left out) as ``map_tree.Task``s: the
hall (``project``) is the column's label (``Projects · faro``, ``Areas · huerto``; a flat note's bucket,
``Projects``), the turn is the column's bucket, the size the note's. Your rooms (``ui/session_rooms.json``) come after
them, loose, in their own size and skin. ``looks`` gives each group one light of the 30 skins (its hall and its rooms
wear that light's skins) and the words each title shows: the group, the name and the turn badge. The cemetery biome
keeps a room of its own (``GRAVE``).
"""

from __future__ import annotations

import zlib
from pathlib import Path, PurePosixPath

from cli_avatars.app import biome, map_tree, mvp_tasks
from cli_avatars.app.room_skins import SKINS, dress

TURN = dict(mvp_tasks.SECTIONS)
GRAVE = "~cementerio"
GRAVE_ID = "cementerio"
GRAVE_NAME = "Cementerio"
MINE = "~"  # slug prefix of your rooms: "~room-1"
MINE_KICKER = "Tu sala"
LIGHTS = ("amber", "blue", "green", "red")
TITLE_CHARS = 24
_TAKEN = ("Atelier", "Forja", GRAVE_NAME)


def read(root: Path | str) -> tuple[list[map_tree.Task], list[str]]:
    """The open tasks and your rooms as map tasks, and the groups that hold a task."""
    root = Path(root)
    rows, groups, names = _rows(root)
    out = [map_tree.Task(title, slug, mvp_tasks.badge(task) or "Vault", "", _bytes(root, task.rel), turn)
           for task, turn, title, slug in rows]
    return out + mine(names), groups


def rel_of(root: Path | str, name: str) -> str:
    """MVP.4: the vault path of the task whose room is called ``name``; ``""`` for any other room."""
    rows, _groups, _names = _rows(Path(root))
    return next((task.rel for task, _turn, title, _slug in rows if title == name), "")


def by_rel(root: Path | str) -> dict[str, str]:
    """MVP.6: each open task's room name by its vault path."""
    rows, _groups, _names = _rows(Path(root))
    return {task.rel: title for task, _turn, title, _slug in rows}


def _rows(root: Path) -> tuple[list, list[str], set]:
    """``(task, turn, room title, slug)`` per open task, the groups, the names taken."""
    found = [(t, mvp_tasks.bucket(t)) for t in mvp_tasks.load_tasks(root)]
    found = [(t, turn) for t, turn in found if turn != mvp_tasks.CLOSED]
    groups = sorted({mvp_tasks.badge(t) or "Vault" for t, _turn in found})
    names = {n.casefold() for n in (*_TAKEN, *groups)}
    slugs: set = set()
    rows = []
    for task, turn in found:
        title = _unique(mvp_tasks.preview(task)["title"][:TITLE_CHARS], names)
        rows.append((task, turn, title, _unique(PurePosixPath(task.rel).stem or "task", slugs)))
    return rows, groups, names


def mine(names: set) -> list[map_tree.Task]:
    """The rooms you built, loose, in their size and skin."""
    from cli_avatars.app import session_rooms as sr
    from cli_avatars.app.custom_rooms import SIZE_TILES

    try:
        rooms, _looks = sr.load_custom(sr.store_path())
    except OSError:
        return []
    return [map_tree.Task(_unique(r.name, names), MINE + r.rid, skin=r.skin, tiles=SIZE_TILES[r.size])
            for r in rooms]


def mine_stamp() -> tuple | None:
    """Changes when your rooms' file does: one stat."""
    from cli_avatars.app import session_rooms as sr

    try:
        info = sr.store_path().stat()
    except OSError:
        return None
    return info.st_mtime_ns, info.st_size


def hall_words(group: str) -> tuple[str, str]:
    """``(kicker, title)`` of a group's hall: ``Projects · faro`` is ``("Projects", "faro")``."""
    kicker, _, name = group.partition(" · ")
    return (kicker, name) if name else ("", group)


def skin(index: int, key: str) -> str:
    """A skin of the ``index``-th group's light, picked by ``key``: the same vault dresses the same map."""
    family = sorted(s for s, found in SKINS.items() if found.light == LIGHTS[index % len(LIGHTS)])
    return family[zlib.crc32(key.encode()) % len(family)]


def looks(tasks, groups, biomes: dict) -> dict:
    """Placer key to ``(skin, words)``: a hall's skin (none under a biome) and words, each room's."""
    groups = list(groups)
    out = {GRAVE: ("", ["", GRAVE_NAME])}
    for i, g in enumerate(groups):
        out[map_tree.PROJECT + g] = ("" if g in biomes else skin(i, g), list(hall_words(g)))
    for task in tasks:
        if task.slug.startswith(MINE):
            out[task.slug] = (task.skin, [MINE_KICKER, task.title])
        elif task.project in groups:
            index = groups.index(task.project)
            hall = hall_words(task.project)[1] or task.project
            out[task.slug] = (skin(index, task.slug), [hall, task.title, task.turn])
    return out


def skinned(name: str, origin, size, skin_id: str, doors) -> dict:
    """A room in a kit skin, its corridor doors in the skin's door piece."""
    w, h = size
    return {"name": name, "origin": list(origin), "size": [w, h], "floor": 0,
            "structure": dress(skin_id, w, h, {cell: "skin" for cell in doors})}


def biomes(root: Path | str, groups) -> dict:
    """``{group: biome}`` for the project halls whose note names one (``biome: cementerio``)."""
    folders = {hall_words(g)[1]: g for g in groups if hall_words(g)[0] == "Projects"}
    return {folders[name]: found for name, found in biome.read(root, list(folders)).items()}


def stamp(root: Path | str, groups) -> tuple:
    """Changes when a hall's note, your rooms' file or the task links do (MVP.5: every MCP task verb writes them)."""
    from vault import task_links

    folders = [hall_words(g)[1] for g in groups if hall_words(g)[0] == "Projects"]
    return biome.stamp(root, folders), mine_stamp(), task_links.stamp(root)


def _bytes(root: Path, rel: str) -> int:
    path = root / rel
    try:
        return (path / "TASK.md" if path.is_dir() else path).stat().st_size
    except OSError:
        return 0


def _unique(text: str, taken: set) -> str:
    out, n = text, 2
    while out.casefold() in taken:
        out, n = f"{text} {n}", n + 1
    taken.add(out.casefold())
    return out
