"""VAULT.1: with ``vault.root`` set the Dungeon opens with one room, the Atelier, and its orchestrator chat. No Tk.

The Atelier is the topic ``atelier``: Claude is its participant and its folder is ``brain.root``, else the vault. The floor shows only the
Atelier (``AtelierRooms``); nothing is saved for it. Opening the chat starts no CLI: Send or Enter does.
VAULT.2: each active task (``doing``) gets a room, re-read when the watcher sees a change.
DUNGEON-MAP.2: the Forja and the task rooms take their spots from ``map_place``; rooms placed before keep theirs.
DUNGEON-MAP.3: projects, their tasks and subtasks as a tree (``map_tree``); a tree room names its ``parent``.
DUNGEON-MAP.5: the map file's hand positions and sizes (``map_file.Plan``) by room id; the open map lays itself again
from the file when its content changes (one stat per poll) or on ``reload`` (the ``rooms_reload`` control verb).
DUNGEON-MAP.6: each corridor names the room it leads to (``link``) and carries a few kit objects (``map_props``).
DUNGEON-MAP.7: a project whose note names a ``biome`` gets that biome's pieces (``biome``); none: today's room. The
open map stats each project's note at its poll and lays itself again when one changes.
MVP.3: with ``ui.mvp`` (``use_mvp``) the rooms are the tasks column's open tasks, a hall per PARA project or area,
each titled with its turn, the halls and rooms in kit skins, your rooms loose and the cemetery biome in its own room
(``mvp_rooms``), on the column's vault.
"""

from __future__ import annotations

from pathlib import Path

from cli_avatars.app import biome, forge, map_file, map_place, map_props, map_tree, mvp_rooms, tiers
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
GRAVE = mvp_rooms.GRAVE
MVP = False


def use_mvp(on: bool) -> None:
    """Lay the single window's map (``mvp_rooms``) from now on, or the vault map as before."""
    global MVP
    MVP = bool(on)


def room_id(key: str) -> str:
    """A placer key as the map file's room id: ``project:<name>``, ``task:<slug>``, ``forja``."""
    if key in (FORJA, GRAVE):
        return "forja" if key == FORJA else mvp_rooms.GRAVE_ID
    return f"project:{key[len(map_tree.PROJECT):]}" if key.startswith(map_tree.PROJECT) else f"task:{key}"


def room_key(rid: str) -> str:
    """The placer key of a room id."""
    kind, _, name = rid.partition(":")
    if rid == mvp_rooms.GRAVE_ID:
        return GRAVE
    return FORJA if rid == "forja" else map_tree.PROJECT + name if kind == "project" else name


def read(root: Path | str) -> tuple[list, list]:
    """The vault's active tasks (``map_tree.Task``) and its projects with one; with ``use_mvp``, ``mvp_rooms.read``."""
    if MVP:
        return mvp_rooms.read(root)
    from vault import forum
    from vault import layout as layout_dir

    rows = sorted(forum.active(root, MAX_TASKS), key=lambda t: t.path.stem)
    tasks = map_tree.read(rows, layout_dir.PROJECTS)
    return tasks, sorted({t.project for t in tasks} - {""})


def lay(tasks, projects=(), plan: map_file.Plan | None = None, kept: dict | None = None) -> dict:
    """Every room's spot, the ``plan``'s hand positions and sizes honoured."""
    plan = plan or map_file.Plan()
    pins = {room_key(rid): at for rid, at in plan.pins().items()}
    return map_place.lay((0, 0, *SIZE), wants(tasks, projects, task_sizes(plan)), kept, [TITLE], pins)


def task_sizes(plan: map_file.Plan) -> dict:
    """The ``plan``'s task sizes by slug."""
    return {room_key(rid): size for rid, size in plan.sizes().items() if rid.startswith("task:")}


def wants(tasks, projects=(), sizes=None) -> list[map_place.Want]:
    """The Forja (unless a task took its name), the ``projects`` and a room per ``(title, slug, ...)`` task
    (``map_tree.Task``, ``sizes`` by slug), in placing order; nothing hangs off the Atelier's back walls."""
    forja = [map_place.Want(FORJA, forge.SIZE, forge.POINTS, anchor=False, title=(0, 8, 10, 5))]
    if any(task[0].lower() == forge.NAME.lower() for task in tasks):
        forja = []
    front = tuple(p for p in map_place.points((0, 0, *SIZE)) if p[0] in "es")  # its back walls stay whole
    grave = [map_place.Want(GRAVE, map_tree.SIZES["XL"], front, level="project", title=(0, 12, 10, 5))]
    return forja + map_tree.wants(tasks, projects, front, TASK_SIZE, sizes) + (grave if MVP else [])


def layout(tasks=(), spots: dict | None = None, projects=(), sizes=None, biomes=None) -> dict:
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
    order[GRAVE] = (len(projects), mvp_rooms.GRAVE_NAME)
    if MVP:
        biomes = {**(biomes or {}), mvp_rooms.GRAVE_NAME: mvp_rooms.GRAVE_ID}
    looks = mvp_rooms.looks(tasks, projects, biomes) if MVP else {}
    parents = {w.key: w.parent for w in wants(tasks, projects, sizes)}
    rects = {map_place.ROOT: (0, 0, w, h)}
    for key, spot in spots.items():
        placed, anchor = spot.placed, rects.get(spot.at)
        rects[key] = placed.room
        if key == FORJA:
            built = forge.attach(built, {"name": spot.at, "origin": anchor[:2], "size": anchor[2:]}, spot.point, placed)
            continue
        n, title = order[key]
        project = key.startswith(map_tree.PROJECT) or key == GRAVE
        session = {} if project else {"session": f"task:{key}"}  # a project's chat comes with room folders
        cells: dict = {}
        for owner, cell in placed.doors:
            cells.setdefault(owner, {})[cell] = True
        rooms = [_opened(r, anchor, cells[0]) for r in built["rooms"]] if 0 in cells else list(built["rooms"])
        for i, (u, v, cw, ch) in enumerate(placed.corridors):
            name = f"~{'project' if project else 'task'}-{n}" + (f"-{i}" if i else "")
            hall = _shell(name, (u, v), (cw, ch), None, _CORRIDOR_LOOK, cells.get(i + 1, {}))
            rooms.append(dict(hall, corridor=True, link=room_id(key), **session))
        u, v, tw, th = placed.room
        skin, words = looks.get(key, ("", None))
        doors = cells.get(len(placed.corridors) + 1, {})
        task = mvp_rooms.skinned(title, (u, v), (tw, th), skin, doors) if skin else \
            _shell(title, (u, v), (tw, th), None, _SIMPLE_LOOKS[n % len(_SIMPLE_LOOKS)], doors)
        if words:
            task.update(words=words, awake=True)
        up = parents.get(key, "")
        tree = {"parent": f"project:{up[len(map_tree.PROJECT):]}" if up.startswith(map_tree.PROJECT) else f"task:{up}"}
        rooms.append(dict(task, kind="project" if project else "task", **session, **(tree if up else {})))
        built = dict(built, rooms=rooms)
    return biome.dress(map_props.dress(built), biomes)


class AtelierRooms(SessionRooms):
    """The Dungeon's room model in vault mode: no stored sessions or built rooms, the Atelier and the active tasks."""

    def __init__(self, vault: Path | str | None = None) -> None:
        super().__init__(None)
        self._atelier = layout()
        self._vault, self._watcher, self._next, self._spots = vault, None, 0.0, {}
        self._stamp, self._plan = None, None
        self._projects, self._notes = [], ()
        self.on_change = None  # MVP.5: the tasks column re-reads with the map

    def layout(self, now: float) -> dict:
        if self._vault is not None and now >= self._next:
            from vault import watch

            self._next = now + watch.EVERY_S
            self._watcher = self._watcher or watch.Watcher(self._vault)
            changed = self._watcher.poll()
            stamp = map_file.stamp(self._vault)
            if stamp != self._stamp or self._plan is None:
                self._stamp, plan = stamp, map_file.read(self._vault)
                if plan != self._plan:
                    rp.configure(plan.rules)
                    self._plan, self._spots, changed = plan, {}, True
            notes = mvp_rooms if MVP else biome
            if self._notes != notes.stamp(self._vault, self._projects):
                changed = True
            if changed:
                tasks, projects = read(self._vault)
                self._projects, self._notes = projects, notes.stamp(self._vault, projects)
                self._spots = lay(tasks, projects, self._plan, self._spots)
                found = mvp_rooms.biomes if MVP else biome.read
                self._atelier = layout(tasks, self._spots, projects, task_sizes(self._plan),
                                       found(self._vault, projects))
                if self.on_change is not None:
                    self.on_change()
        return self._atelier

    def reload(self) -> None:
        """Read the map file and the tasks again and lay the whole map from them at the next ``layout``."""
        self._next, self._stamp, self._plan, self._watcher = 0.0, None, None, None


def install(app, mvp: bool = False) -> bool:
    """Before the Dungeon is built: the Atelier-only room model when the vault is on, with its map's corridor rules.
    ``mvp``: the single window's map, on the tasks column's vault."""
    root = tiers.vault_root(getattr(app, "config", None))
    use_mvp(mvp)
    if mvp:
        from cli_avatars.app import mvp_tasks

        root = mvp_tasks.mvp_vault_root(getattr(app, "config", None), mvp_tasks.data_dir(app))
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
