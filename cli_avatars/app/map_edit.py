"""DUNGEON-MAP.5: read and rearrange the vault map through ``.dungeon/map.json``. No Tk.

``read`` lays the map as the file and the vault say (as the app does when the file changes) and names every room by
id. ``reorganize`` takes moves (``{"id", "position"}``) and resizes (``{"id", "size"}``), or clears every hand
setting, checks the whole result (known room, its kind's sizes, in bounds, every hand-placed room where it was put:
no overlap, a corridor to the room it hangs off) and writes the file once, atomically, or refuses with why. A project
moves with its tasks, a task with its subtasks. ``move`` and ``resize`` are one-item ``reorganize`` calls.
DUNGEON-MAP.6: the editor's writes take the same path: ``reset`` (a room back to the placer), ``restore`` (a saved
``snapshot``, its undo) and ``fits`` (the drag's quick check, before ``reorganize`` checks it whole).
"""

from __future__ import annotations

from pathlib import Path

from cli_avatars.app import map_file, map_place, map_tree, vault_atelier
from cli_avatars.app import room_place as rp

FIXED = ("atelier", "forja", "cementerio")
KIND_SIZES = {"project": ("XL",), "task": ("S", "M", "L")}
LETTERS = {v: k for k, v in map_tree.SIZES.items()}
HOW = 'each item is {"id": <room id>, "position": [u, v]} and/or {"id": <room id>, "size": "S"}'


def read(root: Path | str) -> dict:
    """Every room (id, kind, title, size, tiles, position, parent, doors, hall, pinned), the corridor rules and the
    bounds of a hand position."""
    tasks, projects, plan, spots = _state(root, map_file.read(root))
    return {"rooms": _rooms(tasks, projects, plan, spots), "corridors": _rules(plan.rules),
            "bounds": [-map_file.REACH, map_file.REACH], "file": map_file.PATH}


def move(root: Path | str, rid: str, position) -> dict:
    return reorganize(root, [{"id": rid, "position": position}])


def resize(root: Path | str, rid: str, size: str) -> dict:
    return reorganize(root, [{"id": rid, "size": size}])


def reorganize(root: Path | str, moves=None, clear: bool = False, dry: bool = False) -> dict:
    """Apply ``moves`` (on top of the file's hand settings, none with ``clear``) whole or not at all; ``dry``: check
    only, write nothing."""
    tasks, projects, plan, spots = _state(root, map_file.read(root))
    now = {r["id"]: r for r in _rooms(tasks, projects, plan, spots)}
    rooms = {} if clear else {rid: {**({"at": list(at)} if at else {}), **({"size": size} if size else {})}
                              for rid, at, size in plan.rooms}
    items = moves if isinstance(moves, list) else [] if moves is None else None
    if items is None:
        return _no(HOW)
    wants = vault_atelier.wants(tasks, projects, vault_atelier.task_sizes(plan))
    told = {i.get("id") for i in items if isinstance(i, dict) and "position" in i}
    moved: set = set()
    for item in items:
        why = _check(item, now)
        if why:
            return _no(why)
        rid = item["id"]
        if "size" in item:
            rooms.setdefault(rid, {})["size"] = item["size"]
        if "position" in item:
            du, dv = (a - b for a, b in zip(item["position"], now[rid]["position"], strict=True))
            for key in _family(wants, vault_atelier.room_key(rid)):
                member = vault_atelier.room_id(key)
                if member == rid or member not in told:
                    u, v = now[member]["position"]
                    rooms.setdefault(member, {})["at"] = [u + du, v + dv]
                    moved.add(member)
    for rid in sorted(moved):
        if not map_file.position_ok(rooms[rid]["at"]):
            return _no(f"{rid} at {rooms[rid]['at']} is out of bounds: u and v stay within "
                       f"{-map_file.REACH} to {map_file.REACH}")
        why = _blocked(rid, rooms[rid]["at"], now, moved, " (map_read shows what is free)")
        if why:
            return _no(why)
    return _commit(root, tasks, projects, plan, rooms, moved | {i["id"] for i in items}, sorted(moved), dry)


def reset(root: Path | str, rid: str) -> dict:
    """``rid`` back where the placer puts it (a project with its tasks); its size stays."""
    tasks, projects, plan, spots = _state(root, map_file.read(root))
    now = {r["id"]: r for r in _rooms(tasks, projects, plan, spots)}
    why = _check({"id": rid, "size": ""}, now) if rid in FIXED or rid not in now else ""
    if why:
        return _no(why)
    rooms = snapshot(root)
    family = _family(vault_atelier.wants(tasks, projects, vault_atelier.task_sizes(plan)), vault_atelier.room_key(rid))
    members = [rid] if now[rid]["kind"] == "task" else [vault_atelier.room_id(k) for k in family]
    for member in members:
        rooms.get(member, {}).pop("at", None)
    rooms = {k: r for k, r in rooms.items() if r}
    return _commit(root, tasks, projects, plan, rooms, set(members), members)


def snapshot(root: Path | str) -> dict:
    """The file's hand settings as its ``rooms`` block."""
    return {rid: {**({"at": list(at)} if at else {}), **({"size": size} if size else {})}
            for rid, at, size in map_file.read(root).rooms}


def restore(root: Path | str, rooms: dict) -> dict:
    """Write a ``snapshot`` back, checked whole as any write."""
    tasks, projects, plan, _spots = _state(root, map_file.read(root))
    return _commit(root, tasks, projects, plan, rooms, set(rooms), sorted(rooms))


def fits(rooms: dict, moves: dict) -> str:
    """Why ``moves`` (room id to ``[u, v]``) cannot stand among ``rooms`` (``read``'s, by id), ``""`` when they can.
    Quick: bounds, overlaps and the corridor's reach; ``reorganize`` lays the whole map before it writes."""
    for rid, at in moves.items():
        if not map_file.position_ok(at):
            return f"{rid} at {list(at)} is out of bounds"
        why = _blocked(rid, at, rooms, set(moves))
        if why:
            return why
        parent = rooms[rid]["parent"]
        if parent not in moves and parent in rooms and _gap((*at, *rooms[rid]["tiles"]), _rect(rooms[parent])) > \
                map_place.PIN_LEN:
            return f"{rid} is too far from {parent}: a corridor runs at most {map_place.PIN_LEN} tiles"
    return ""


def _gap(a: tuple, b: tuple) -> int:
    return max(b[0] - a[0] - a[2], a[0] - b[0] - b[2], b[1] - a[1] - a[3], a[1] - b[1] - b[3], 0)


def _commit(root, tasks, projects, plan, rooms: dict, touched: set, moved: list, dry: bool = False) -> dict:
    """Lay the map with ``rooms`` as the hand settings; write them when every pinned room stands where it was put."""
    new = map_file.Plan(plan.rules, tuple((rid, tuple(r["at"]) if "at" in r else None, r.get("size", ""))
                                          for rid, r in sorted(rooms.items())))
    _tasks, _projects, _plan, laid = _state(root, new, tasks, projects)
    after = {r["id"]: r for r in _rooms(tasks, projects, new, laid)}
    for rid, at in new.pins().items():
        if rid in after and after[rid]["position"] != list(at):
            return _no(_blocked(rid, at, after, {rid}) or f"{rid} at {list(at)}: no free corridor of at most "
                       f"{map_place.PIN_LEN} tiles reaches it; move it closer")
    if not dry:
        map_file.save_rooms(root, rooms)
    return {"ok": True, "why": "", "moved": moved, "rooms": [after[r] for r in sorted(set(after) & touched)]}


def _state(root, plan: map_file.Plan, tasks=None, projects=None):
    if tasks is None:
        tasks, projects = vault_atelier.read(root)
    rp.configure(plan.rules)
    return tasks, projects, plan, vault_atelier.lay(tasks, projects, plan)


def _check(item: object, now: dict) -> str:
    """Why ``item`` cannot apply, ``""`` when it can."""
    if not isinstance(item, dict) or not isinstance(item.get("id"), str) or not {"position", "size"} & set(item):
        return HOW
    rid = item["id"]
    if rid in FIXED:
        return f"{rid} stays where it is: only project and task rooms move or resize"
    if rid not in now:
        return f"unknown room {rid}: map_read lists the room ids"
    position = item.get("position")
    if "position" in item and not (isinstance(position, list) and len(position) == 2 and all(
            isinstance(n, int) and not isinstance(n, bool) for n in position)):
        return f"{rid}: position is [u, v], two whole tiles"
    if "position" in item and not map_file.position_ok(position):
        return f"{rid} at {position} is out of bounds: u and v stay within {-map_file.REACH} to {map_file.REACH}"
    kind = now[rid]["kind"]
    if "size" in item and item["size"] not in KIND_SIZES[kind]:
        return f"{rid}: a {kind} room is {' or '.join(KIND_SIZES[kind])}"
    return ""


def _family(wants, key: str) -> list[str]:
    """``key`` and every room of the tree under it: a project's tasks, a task's subtasks."""
    out = [key]
    for want in wants:
        if want.parent in out:
            out.append(want.key)
    return out


def _blocked(rid: str, at, rooms: dict, moving: set, more: str = "") -> str:
    """What ``rid`` at ``at`` would overlap among ``rooms`` (rooms and corridors not ``moving``), ``""``: nothing."""
    gap, size = rp.RULES.room_gap, rooms[rid]["tiles"]
    clear = (at[0] - gap, at[1] - gap, size[0] + 2 * gap, size[1] + 2 * gap)
    still = [r for r in rooms.values() if r["id"] not in moving]
    hit = [r["id"] for r in still if rp.overlaps(clear, _rect(r))]
    hit += [f"the corridor of {r['id']}" for r in still if r["parent"] not in moving
            and any(rp.overlaps(clear, tuple(c)) for c in r["hall"])]
    if rp.overlaps(clear, vault_atelier.TITLE):
        hit.append("the Atelier's title")
    return f"{rid} at {list(at)} overlaps {', '.join(hit)}{more}" if hit else ""


def _rect(room: dict) -> tuple:
    return (*room["position"], *room["tiles"])


def _rooms(tasks, projects, plan: map_file.Plan, spots: dict) -> list[dict]:
    titles = {t.slug: t.title for t in tasks} | {map_tree.PROJECT + p: p for p in projects}
    titles[vault_atelier.GRAVE] = vault_atelier.mvp_rooms.GRAVE_NAME
    pins = plan.pins()
    w, h = vault_atelier.SIZE
    out = {"atelier": {"id": "atelier", "kind": "atelier", "title": vault_atelier.NAME, "size": "", "tiles": [w, h],
                       "position": [0, 0], "parent": "", "doors": [], "hall": [], "pinned": False}}
    rects = {map_place.ROOT: (0, 0, w, h)}
    for key, spot in spots.items():
        rid, placed = vault_atelier.room_id(key), spot.placed
        kind = rid if rid in FIXED else rid.split(":")[0]
        parent = vault_atelier.room_id(spot.at) if spot.at != map_place.ROOT else "atelier"
        out[rid] = {"id": rid, "kind": kind, "title": titles.get(key, "Forja"),
                    "size": "" if kind in FIXED else LETTERS.get(tuple(placed.room[2:]), ""),
                    "tiles": list(placed.room[2:]), "position": list(placed.room[:2]), "parent": parent,
                    "doors": [], "hall": [list(c) for c in placed.corridors],
                    "pinned": tuple(pins.get(rid, ())) == tuple(placed.room[:2])}
        chain = placed.rects(rects.get(spot.at, (0, 0, w, h)))
        rects[key] = placed.room
        cells = [(chain[o][0] + du, chain[o][1] + dv) for o, (du, dv) in placed.doors]
        if cells:
            out[rid]["doors"].append({"to": parent, "at": list(cells[-1])})
            out[parent]["doors"].append({"to": rid, "at": list(cells[0])})
    return list(out.values())


def _rules(rules: rp.Corridors) -> dict:
    return {"width": rules.width, "min_len": rules.min_len,
            "max_len": {"project": rules.max_project, "task": rules.max_task}, "room_gap": rules.room_gap,
            "allow_jog": rules.allow_jog, "auto_reflow": rules.auto_reflow}


def _no(why: str) -> dict:
    return {"ok": False, "why": why}
