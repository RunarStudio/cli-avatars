"""DUNGEON-MAP.3: the vault map as a tree: projects, their tasks, the subtasks of L tasks, the loose tasks. No Tk.

A project is a ``1-Projects/<name>`` folder with an active task (``general``, where ``ROOM new`` files tasks with no
project, and ``2-Areas`` are not projects): an XL room off the Atelier. A task of a project is S, M or L by its note's
size and hangs off the project's room; a task whose ``parent`` names an L task of its project hangs off that task, a
``parent`` that is S or M passes to its nearest L ancestor, else the project. Loose tasks keep today's room and fill
the gaps.
DUNGEON-MAP.5: ``sizes`` (a task's slug to S, M or L, from the map file) wins over the note's size.
MVP.3: a task may carry its column ``turn`` (its title and badge keep a patch of dark past its front corner, as a
project's), a ``skin`` and fixed ``tiles`` (a loose room of yours keeps its size).
"""

from __future__ import annotations

from typing import NamedTuple

from cli_avatars.app import map_place

SIZES = {"S": (8, 6), "M": (10, 8), "L": (14, 10), "XL": (18, 12)}
M_FROM, L_FROM = 1024, 3072  # note bytes
BYTES = {"S": 0, "M": M_FROM, "L": L_FROM}  # a size override as a note size
PROJECT = "~project-"
NONE = "general"


class Task(NamedTuple):
    title: str
    slug: str
    project: str = ""  # its project room's name; "" loose
    parent: str = ""  # another task's slug
    bytes: int = 0
    turn: str = ""
    skin: str = ""
    tiles: tuple = ()


def size(note_bytes: int) -> str:
    return "L" if note_bytes >= L_FROM else "M" if note_bytes >= M_FROM else "S"


def wants(tasks, projects, front: tuple[str, ...], loose_size, sizes=None) -> list[map_place.Want]:
    """Projects first (off the Atelier's ``front`` or an earlier project), then their tasks level by level, then the
    loose tasks as today (or their ``sizes``)."""
    sizes = sizes or {}
    tasks = [Task(*t) for t in tasks]
    tasks = [t._replace(bytes=BYTES[sizes[t.slug]]) if sizes.get(t.slug) in BYTES else t for t in tasks]
    loose = {t.slug: SIZES[sizes[t.slug]] for t in tasks if sizes.get(t.slug) in BYTES}
    projects = [p for p in projects if any(t.project == p for t in tasks)]
    tree = [t for t in tasks if t.project in projects]
    title = (0, SIZES["XL"][1], 10, 5)  # kept dark past the front corner, as the Forja's
    out = [map_place.Want(PROJECT + p, SIZES["XL"], front, level="project", title=title) for p in projects]
    at = {t.slug: _parent(t, {u.slug: u for u in tree}) for t in tree}
    placed, left = {PROJECT + p for p in projects}, tree
    while left:
        ready = [t for t in left if at[t.slug] in placed] or left  # none ready: L tasks naming each other
        for t in ready:
            at[t.slug] = at[t.slug] if at[t.slug] in placed else PROJECT + t.project
            dim = SIZES[size(t.bytes)]
            out.append(map_place.Want(t.slug, dim, parent=at[t.slug], title=(0, dim[1], 10, 5) if t.turn else None))
        placed |= {t.slug for t in ready}
        left = [t for t in left if t.slug not in placed]
    return out + [map_place.Want(t.slug, loose.get(t.slug, tuple(t.tiles) or loose_size), front) for t in tasks
                  if t.project not in projects]


def _parent(task: Task, tree: dict) -> str:
    """The nearest L ancestor of ``task`` in its project, else its project's room."""
    seen, up = {task.slug}, tree.get(task.parent)
    while up is not None and up.project == task.project and up.slug not in seen:
        if size(up.bytes) == "L":
            return up.slug
        seen.add(up.slug)
        up = tree.get(up.parent)
    return PROJECT + task.project


def read(rows, projects_dir: str) -> list[Task]:
    """A ``Task`` per forum row: its project folder (when under ``projects_dir``), ``parent`` and note size."""
    from vault import store

    out = []
    for row in rows:
        path = row.path
        project = path.parent.parent.name if path.parent.parent.parent.name == projects_dir else ""
        try:
            parent, note_bytes = str(store.head(path).meta.get("parent") or ""), path.stat().st_size
        except (OSError, ValueError):
            parent, note_bytes = "", 0
        parent = parent.strip().removeprefix("[[").removesuffix("]]").removesuffix(".md")
        out.append(Task(row.title[:24], path.stem, "" if project == NONE else project, parent, note_bytes))
    return out
