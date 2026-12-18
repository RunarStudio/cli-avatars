"""Single-window MVP: which tasks land in which list, and which vault they come from.

No Tk. The on-screen window reads notes through ``vault.room_read`` and buckets
through ``vault.para``. ``vault.root`` wins when it is set; otherwise the lists
use ``<data_dir>/vault`` and never another tree.
"""

from __future__ import annotations

from pathlib import Path

from cli_avatars.desktop.settings import mvp_enabled
from vault import layout, para

SECTIONS = (("te_toca", "Te toca"), ("a_medias", "A medias"), ("esperando", "Esperando"))
COLORS = {"te_toca": "#ffcf4a", "a_medias": "#7aa8ff", "esperando": "#8fbfa0"}
CLOSED = "closed"
BACKLOG = "backlog"
TITLES = {**dict(SECTIONS), BACKLOG: "Backlog"}
_DONE = {"done", "archived"}
_DOING = {"doing", "in_progress", "review"}
_OPEN = {"", "todo", "open", "new", BACKLOG}
_DANIEL = "daniel"
_OWNER = {_DANIEL, "owner", "human", "user", "you", "dueño", "humano"}
_LABEL = {
    layout.PROJECTS: "Projects",
    layout.AREAS: "Areas",
    layout.RESOURCES: "Resources",
    layout.ARCHIVE: "Archive",
}
# Centre views the ⋯ menu used to open. Hidden while ``ui.mvp`` is on.
HIDDEN_CENTERS = frozenset({
    "throne", "recap", "mailroom", "repos", "projects", "memory", "forum", "log", "para", "sessions", "memmap",
})
LEGACY_CHROME = (
    "throne", "chat", "board", "more", "recap", "mailroom", "repos", "memory", "sessions", "memmap", "forum", "log",
)


def mvp_vault_root(config: object, data_dir: Path | str) -> Path:
    """``vault.root`` when configured, otherwise ``<data_dir>/vault``.

    The four PARA folders are created when they are missing. Starter notes are
    not written, so an empty folder stays an empty vault.
    """
    from vault.layout import root_from

    chosen = root_from(config)
    path = chosen if chosen is not None else Path(data_dir) / "vault"
    ensure_para(path)
    return path


def ensure_para(root: Path | str) -> None:
    """``1-Projects`` … ``4-Archive``. A folder that cannot be made is left as it is."""
    root = Path(root)
    for name in (layout.PROJECTS, layout.AREAS, layout.RESOURCES, layout.ARCHIVE):
        try:
            (root / name).mkdir(parents=True, exist_ok=True)
        except OSError:
            return


def vault_caption(config: object) -> str:
    """A short vault name for the toolbar. Never a full path."""
    from vault.layout import root_from

    chosen = root_from(config)
    if chosen is None:
        return "Vault"
    return chosen.name or "Vault"


def load_tasks(root: Path | str) -> list:
    """Room folders and task notes. A missing vault is an empty list."""
    from vault.room_read import rooms

    try:
        return list(rooms(root))
    except OSError:
        return []


def classify(tasks: list) -> dict[str, list]:
    """``te_toca``, ``a_medias``, ``esperando``, ``backlog`` (hidden until opened) and ``closed`` (done / archived)."""
    groups: dict[str, list] = {key: [] for key, _title in SECTIONS}
    groups[BACKLOG], groups[CLOSED] = [], []
    for task in tasks:
        groups[bucket(task)].append(task)
    for rows in groups.values():
        rows.sort(key=lambda task: (_text(getattr(task, "title", "")) or _text(getattr(task, "id", ""))).casefold())
    return groups


def bucket(task) -> str:
    """One list key. «Te toca»: your turn, blocked, waiting, input or an open question. Backlog: ``backlog``, or
    ``todo`` nobody holds. Done and archived leave the lists."""
    status = _status(task)
    if status in _DONE:
        return CLOSED
    turn = _text(getattr(task, "turn", "")).casefold()
    if turn in _OWNER or status == "blocked" or _waiting(task) or getattr(task, "needs_you", False) is True:
        return "te_toca"
    if status in _DOING or _text(getattr(task, "taken_by", "")):
        return "a_medias"
    if status == BACKLOG or (status in _OPEN and not turn and not _text(getattr(task, "owner_bot", ""))):
        return BACKLOG
    return "esperando"


def badge(task) -> str:
    """PARA bucket and project folder, when the path has one."""
    raw = getattr(task, "para", "")
    name = raw if isinstance(raw, str) else ""
    canon = para.canonical_para(name) if name else None
    label = _LABEL.get(canon or "", name)
    project = _project(_text(getattr(task, "rel", "")))
    if label and project:
        return f"{label} · {project}"
    return label or project


def who(task) -> str:
    """``turn`` and ``taken_by`` when they are set and different; a session holder (``claude:1a2b3c4d``) is its CLI."""
    turn = _text(getattr(task, "turn", ""))
    taken = _text(getattr(task, "taken_by", "")).partition(":")[0]
    if turn and taken and taken.casefold() != turn.casefold():
        return f"{turn} · {taken}"
    return turn or taken


def preview(task) -> dict:
    """Read-only fields for the bottom of the tasks panel."""
    title = _text(getattr(task, "title", "")) or _text(getattr(task, "id", "")) or "Task"
    status = _text(getattr(task, "status", "")) or "open"
    return {
        "title": title,
        "status": status,
        "turn": _text(getattr(task, "turn", "")),
        "taken_by": _text(getattr(task, "taken_by", "")),
        "who": who(task),
        "next": _text(getattr(task, "next", "")),
        "path": _text(getattr(task, "rel", "")),
        "badge": badge(task),
    }


def chrome_visible(config: object) -> tuple[str, ...]:
    """Legacy toolbar and overflow names. Empty while ``ui.mvp`` is on."""
    if mvp_enabled(config):
        return ()
    return LEGACY_CHROME


def toolbar_visible(config: object) -> tuple[str, ...]:
    """Buttons the on-screen toolbar keeps."""
    if mvp_enabled(config):
        return ("refresh", "settings")
    return ("chat", "new_chat", "board", "more", "door", "home", "pin", "menu")


def data_dir(app) -> Path:
    """The app's data folder: its event store's, else the platform default."""
    events = getattr(app, "_events", None)
    directory = getattr(events, "data_dir", None)
    if directory:
        return Path(directory)
    from events import app_data_dir

    return app_data_dir()


def _project(rel: str) -> str:
    parts = [part for part in rel.split("/") if part]
    if parts and parts[0] == para.DUNGEON:
        parts = parts[1:]
    if len(parts) < 2:
        return ""
    name = parts[1]
    if name.casefold() in {"tasks", "task.md"} or name.casefold().endswith(".md"):
        return ""
    return name


def _status(task) -> str:
    return _text(getattr(task, "status", "")).casefold().replace("-", "_").replace(" ", "_")


def _waiting(task) -> str:
    value = getattr(task, "waiting", "")
    return value.strip() if isinstance(value, str) else ""


def _text(value) -> str:
    if not isinstance(value, str):
        return ""
    return " ".join(value.split())
