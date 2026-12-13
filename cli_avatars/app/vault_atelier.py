"""VAULT.1: with ``vault.root`` set the Dungeon opens with one room, the Atelier, and its orchestrator chat. No Tk.

The Atelier is the topic ``atelier``: Claude is its participant and its folder is ``brain.root``, else the vault. The floor shows only the
Atelier (``AtelierRooms``); nothing is saved for it. Opening the chat starts no CLI: Send or Enter does.
VAULT.2: each active task (``doing``) gets a room, re-read when the watcher sees a change.
DUNGEON-MAP.2: the Forja and the task rooms take their spots from ``map_place``; rooms placed before keep theirs.
DUNGEON-MAP.3: projects, their tasks and subtasks as a tree (``map_tree``); a tree room names its ``parent``.
"""

from __future__ import annotations

from pathlib import Path

from cli_avatars.app import forge, map_file, map_place, map_tree, tiers
from cli_avatars.app import room_place as rp
from cli_avatars.app.atelier_stamp import structure
from cli_avatars.app.dungeon_rooms import load_layout
from cli_avatars.app.session_rooms import SessionRooms

NAME = "Atelier"
SIZE = (12, 9)
TASK_SIZE = (10, 8)
FORJA = "~forja"
TITLE = (12, 9, 10, 5)  # the dark past the Atelier's front corner, where its title sits
MAX_TASKS = 92  # with the Atelier and the Forja, the 94 rooms of the big-map mockup


def wants(tasks, projects=()) -> list[map_place.Want]:
    """The Forja (unless a task took its name), the ``projects`` and a room per ``(title, slug, ...)`` task
    (``map_tree.Task``), in placing order; nothing hangs off the Atelier's back walls."""
    forja = [map_place.Want(FORJA, forge.SIZE, forge.POINTS, anchor=False, title=(0, 8, 10, 5))]
    if any(task[0].lower() == forge.NAME.lower() for task in tasks):
        forja = []
    front = tuple(p for p in map_place.points((0, 0, *SIZE)) if p[0] in "es")  # its back walls stay whole
    return forja + map_tree.wants(tasks, projects, front, TASK_SIZE)


def layout(tasks=(), spots: dict | None = None, projects=()) -> dict:
    """The Atelier, dressed as ATELIER.1's backroom (the orchestrator's room), the Forja, the ``projects`` and a room
    per ``(title, slug, ...)`` task, each on its ``map_place`` spot (``spots``, else laid now) and joined by a
    corridor."""
    from cli_avatars.app.boss_rooms import _opened
    from cli_avatars.app.session_rooms import _CORRIDOR_LOOK, _SIMPLE_LOOKS, _shell

    tasks = [map_tree.Task(*t) for t in tasks]
    if spots is None:
        spots = map_place.lay((0, 0, *SIZE), wants(tasks, projects), reserved=[TITLE])
    w, h = SIZE
    room = {"name": NAME, "origin": [0, 0], "size": [w, h], "floor": 0, "structure": structure(w, h),
            "atelier": True, "prop_slots": {"bench": [7.3, 1]}, "kind": "main", "cli": "claude",
            "session": tiers.ATELIER}
    built = {"schema_version": 1, "name": "atelier", "tiling": (load_layout() or {}).get("tiling"), "rooms": [room]}
    order = {t.slug: (n, t.title) for n, t in reversed(list(enumerate(tasks)))}
    order.update({map_tree.PROJECT + p: (n, p) for n, p in enumerate(projects)})
    parents = {w.key: w.parent for w in wants(tasks, projects)}
    rects = {map_place.ROOT: (0, 0, w, h)}
    for key, spot in spots.items():
        placed, anchor = spot.placed, rects.get(spot.at)
        rects[key] = placed.room
        if key == FORJA:
            built = forge.attach(built, {"name": spot.at, "origin": anchor[:2], "size": anchor[2:]}, spot.point, placed)
            continue
        n, title = order[key]
        project = key.startswith(map_tree.PROJECT)
        session = {} if project else {"session": f"task:{key}"}  # a project's chat comes with room folders
        cells: dict = {}
        for owner, cell in placed.doors:
            cells.setdefault(owner, {})[cell] = True
        rooms = [_opened(r, anchor, cells[0]) for r in built["rooms"]] if 0 in cells else list(built["rooms"])
        for i, (u, v, cw, ch) in enumerate(placed.corridors):
            hall = _shell(f"~task-{n}" + (f"-{i}" if i else ""), (u, v), (cw, ch), None, _CORRIDOR_LOOK,
                          cells.get(i + 1, {}))
            rooms.append(dict(hall, corridor=True, **session))
        u, v, tw, th = placed.room
        task = _shell(title, (u, v), (tw, th), None, _SIMPLE_LOOKS[n % len(_SIMPLE_LOOKS)],
                      cells.get(len(placed.corridors) + 1, {}))
        up = parents.get(key, "")
        tree = {"parent": f"project:{up[len(map_tree.PROJECT):]}" if up.startswith(map_tree.PROJECT) else f"task:{up}"}
        rooms.append(dict(task, kind="project" if project else "task", **session, **(tree if up else {})))
        built = dict(built, rooms=rooms)
    return built


class AtelierRooms(SessionRooms):
    """The Dungeon's room model in vault mode: no stored sessions or built rooms, the Atelier and the active tasks."""

    def __init__(self, vault: Path | str | None = None) -> None:
        super().__init__(None)
        self._atelier = layout()
        self._vault, self._watcher, self._next, self._spots = vault, None, 0.0, {}

    def layout(self, now: float) -> dict:
        if self._vault is not None and now >= self._next:
            from vault import forum, watch
            from vault import layout as layout_dir

            self._next = now + watch.EVERY_S
            self._watcher = self._watcher or watch.Watcher(self._vault)
            if self._watcher.poll():
                rows = sorted(forum.active(self._vault, MAX_TASKS), key=lambda t: t.path.stem)
                tasks = map_tree.read(rows, layout_dir.PROJECTS)
                projects = sorted({t.project for t in tasks} - {""})
                self._spots = map_place.lay((0, 0, *SIZE), wants(tasks, projects), self._spots, [TITLE])
                self._atelier = layout(tasks, self._spots, projects)
        return self._atelier


def install(app) -> bool:
    """Before the Dungeon is built: the Atelier-only room model when the vault is on, with its map's corridor rules."""
    root = tiers.vault_root(getattr(app, "config", None))
    if root is None:
        return False
    rp.configure(map_file.load(root))
    app._session_rooms = AtelierRooms(root)
    return True


def open_chat(app) -> bool:
    """The Dungeon tab (the Atelier alone) and the chat dock on the Atelier, on Claude, in ``tiers.atelier_dir``.
    Starts nothing."""
    config = getattr(app, "config", None)
    root, folder = tiers.vault_root(config), tiers.atelier_dir(config)
    if root is None:
        return False
    app.dungeon.show_center("dungeon")
    app._show_chat(topic_id=tiers.ATELIER)
    pane = getattr(getattr(app, "_chat_window", None), "_room", None)
    if pane is None:
        return False
    room = pane._room()
    from vault import layout

    ours = {Path(p).resolve() for p in (root, layout.brain_from(config)) if p is not None}
    if room is not None and (not room.working_dir or Path(room.working_dir) in ours - {folder.resolve()}):
        pane.pick_folder(ask=lambda: str(folder))
    pane.pick_target("claude")
    return True
