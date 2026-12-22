"""Typed models and contract validation for V3 core.

Only the standard library plus ``jsonschema`` (contract validation) is used.
The JSON schemas in ``contracts/`` are the source of truth for the wire
format; the dataclasses here mirror them.
"""

from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any, Literal

CONTRACTS_DIR = Path(__file__).resolve().parent / "contracts"

# S4: a session id is always complete. Fewer than 9 chars means truncated.
SESSION_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{8,127}$")
ENGINE_ID_RE = re.compile(r"^[a-z][a-z0-9_-]{0,31}$")
BOT_KEY_RE = re.compile(r"^([a-z][a-z0-9_-]{0,31}):([A-Za-z0-9][A-Za-z0-9_-]{8,127})$")
_DATETIME_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$")


class ContractError(ValueError):
    """Raised when data does not satisfy a contract schema."""


# --------------------------------------------------------------------------
# Session ids and bot keys (safeguard S4)
# --------------------------------------------------------------------------

def valid_session_id(value: object) -> bool:
    """True only for a complete session id. Short or truncated ids are rejected."""
    return isinstance(value, str) and SESSION_ID_RE.fullmatch(value) is not None


def make_bot_key(engine: str, session_id: str) -> str:
    """Build ``<engine>:<full session id>``. Never completes or truncates an id."""
    if not isinstance(engine, str) or ENGINE_ID_RE.fullmatch(engine) is None:
        raise ValueError("invalid engine id")
    if not valid_session_id(session_id):
        raise ValueError("invalid or truncated session id")
    return f"{engine}:{session_id}"


def split_bot_key(bot_key: str) -> tuple[str, str]:
    match = BOT_KEY_RE.fullmatch(bot_key) if isinstance(bot_key, str) else None
    if match is None:
        raise ValueError("invalid bot key")
    return match.group(1), match.group(2)


# --------------------------------------------------------------------------
# Dataclasses (wire shape = schema shape)
# --------------------------------------------------------------------------

def _drop_none_keys(data: dict[str, Any], keys: tuple[str, ...]) -> dict[str, Any]:
    for key in keys:
        if data.get(key) is None:
            data.pop(key, None)
    return data


@dataclass(frozen=True)
class ProjectRef:
    id: str
    title: str | None


@dataclass(frozen=True)
class NextOption:
    id: str
    label: str


@dataclass(frozen=True)
class NextAction:
    kind: str  # decide | approve | reply | manual (enforced by the schema)
    summary: str
    prompt: str | None = None
    options: tuple[NextOption, ...] | None = None
    link: str | None = None

    def to_dict(self) -> dict[str, Any]:
        data: dict[str, Any] = {"kind": self.kind, "summary": self.summary}
        if self.prompt is not None:
            data["prompt"] = self.prompt
        if self.options is not None:
            data["options"] = [asdict(o) for o in self.options]
        if self.link is not None:
            data["link"] = self.link
        return data

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> NextAction:
        options = data.get("options")
        return cls(
            kind=data["kind"],
            summary=data["summary"],
            prompt=data.get("prompt"),
            options=None if options is None else tuple(NextOption(o["id"], o["label"]) for o in options),
            link=data.get("link"),
        )


@dataclass(frozen=True)
class ChecklistItem:
    id: str
    text: str
    done: bool


@dataclass(frozen=True)
class Task:
    id: str
    source: Literal["local", "notion"]
    title: str
    engine: str | None
    status: str
    on_kanban: bool
    archived: bool
    last_edited_at: str
    projects: tuple[ProjectRef, ...] = ()
    tags: tuple[str, ...] = ()
    url: str | None = None
    externalId: str | None = None  # noqa: N815 - wire name
    ai_board: bool = True
    # Optional, backwards-compatible fields: omitted from the wire when unset.
    next_action: NextAction | None = None
    notes: str | None = None
    checklist: tuple[ChecklistItem, ...] = ()

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        data["projects"] = [asdict(p) for p in self.projects]
        data["tags"] = list(self.tags)
        data["next_action"] = None if self.next_action is None else self.next_action.to_dict()
        data["checklist"] = [asdict(c) for c in self.checklist]
        if not data["checklist"]:
            data.pop("checklist")
        return _drop_none_keys(data, ("externalId", "next_action", "notes"))

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Task:
        return cls(
            id=data["id"],
            source=data["source"],
            title=data["title"],
            engine=data["engine"],
            status=data["status"],
            on_kanban=data["on_kanban"],
            archived=data["archived"],
            last_edited_at=data["last_edited_at"],
            projects=tuple(ProjectRef(p["id"], p["title"]) for p in data["projects"]),
            tags=tuple(data["tags"]),
            url=data["url"],
            externalId=data.get("externalId"),
            ai_board=data["ai_board"],
            next_action=None if data.get("next_action") is None else NextAction.from_dict(data["next_action"]),
            notes=data.get("notes"),
            checklist=tuple(ChecklistItem(c["id"], c["text"], c["done"]) for c in data.get("checklist", ())),
        )


@dataclass(frozen=True)
class BotSession:
    bot_key: str
    engine: str
    session_id: str
    label: str
    status: Literal["idle", "thinking", "busy", "blocked"]
    presence: Literal["live", "stale", "ended"]
    presence_reason: str
    liveness: Literal["pid", "heartbeat", "none"]
    tool: str | None
    project: str | None
    subagents: int
    last_signal_at: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> BotSession:
        return cls(**{name: data[name] for name in cls.__dataclass_fields__})


@dataclass(frozen=True)
class TaskBinding:
    key: str
    task_id: str
    engine: str
    session_id: str | None
    level: Literal["explicit", "project", "engine"]
    source: Literal["ui", "emit", "env", "rule"]
    created_at: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> TaskBinding:
        return cls(**{name: data[name] for name in cls.__dataclass_fields__})


def binding_key(task_id: str, engine: str, session_id: str | None) -> str:
    """``<task_id>|<engine>:<session_id>``; engine-level bindings use ``-``."""
    if session_id is None:
        return f"{task_id}|{engine}:-"
    if not valid_session_id(session_id):
        raise ValueError("invalid or truncated session id")
    return f"{task_id}|{engine}:{session_id}"


@dataclass(frozen=True)
class EngineWip:
    tasks_in_progress: int
    bots_live: int


@dataclass(frozen=True)
class ProjectWip:
    project_id: str | None
    tasks_in_progress: int


@dataclass(frozen=True)
class Mismatch:
    kind: Literal["bot_on_inactive_task", "engine_differs", "in_progress_without_bot"]
    task_id: str
    bot_key: str | None


@dataclass(frozen=True)
class WipSummary:
    tasks_in_progress: int = 0
    tasks_working_now: int = 0
    bots_live: int = 0
    bots_stale: int = 0
    bots_unbound: int = 0
    by_engine: dict[str, EngineWip] = field(default_factory=dict)
    by_project: tuple[ProjectWip, ...] = ()
    mismatches: tuple[Mismatch, ...] = ()

    def to_dict(self) -> dict[str, Any]:
        return {
            "tasks_in_progress": self.tasks_in_progress,
            "tasks_working_now": self.tasks_working_now,
            "bots_live": self.bots_live,
            "bots_stale": self.bots_stale,
            "bots_unbound": self.bots_unbound,
            "by_engine": {k: asdict(v) for k, v in self.by_engine.items()},
            "by_project": [asdict(p) for p in self.by_project],
            "mismatches": [asdict(m) for m in self.mismatches],
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> WipSummary:
        return cls(
            tasks_in_progress=data["tasks_in_progress"],
            tasks_working_now=data["tasks_working_now"],
            bots_live=data["bots_live"],
            bots_stale=data["bots_stale"],
            bots_unbound=data["bots_unbound"],
            by_engine={k: EngineWip(**v) for k, v in data["by_engine"].items()},
            by_project=tuple(ProjectWip(**p) for p in data["by_project"]),
            mismatches=tuple(Mismatch(**m) for m in data["mismatches"]),
        )


@dataclass(frozen=True)
class SyncState:
    source: str | None = None
    state: Literal["never", "running", "ok", "failed"] = "never"
    job_id: str | None = None
    last_ok_at: str | None = None
    error: str | None = None


@dataclass(frozen=True)
class EngineInfo:
    id: str
    label: str
    health: Literal["ok", "degraded"] = "ok"


@dataclass(frozen=True)
class Snapshot:
    rev: int
    generated_at: str
    sync: SyncState = field(default_factory=SyncState)
    engines: tuple[EngineInfo, ...] = ()
    columns: tuple[str, ...] = ("not_started", "pending", "in_progress", "done")
    tasks: tuple[Task, ...] = ()
    bots: tuple[BotSession, ...] = ()
    bindings: tuple[TaskBinding, ...] = ()
    wip: WipSummary = field(default_factory=WipSummary)
    v: int = 1

    def to_dict(self) -> dict[str, Any]:
        return {
            "v": self.v,
            "rev": self.rev,
            "generated_at": self.generated_at,
            "sync": asdict(self.sync),
            "engines": [asdict(e) for e in self.engines],
            "columns": list(self.columns),
            "tasks": [t.to_dict() for t in self.tasks],
            "bots": [b.to_dict() for b in self.bots],
            "bindings": [b.to_dict() for b in self.bindings],
            "wip": self.wip.to_dict(),
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Snapshot:
        return cls(
            v=data["v"],
            rev=data["rev"],
            generated_at=data["generated_at"],
            sync=SyncState(**data["sync"]),
            engines=tuple(EngineInfo(**e) for e in data["engines"]),
            columns=tuple(data["columns"]),
            tasks=tuple(Task.from_dict(t) for t in data["tasks"]),
            bots=tuple(BotSession.from_dict(b) for b in data["bots"]),
            bindings=tuple(TaskBinding.from_dict(b) for b in data["bindings"]),
            wip=WipSummary.from_dict(data["wip"]),
        )


# Adapter / connector contracts (spec 3.8 and 3.10): plain data carriers.

@dataclass(frozen=True)
class Capabilities:
    discover: bool
    push: bool
    liveness: Literal["pid", "heartbeat", "none"]


@dataclass(frozen=True)
class SessionObservation:
    engine: str
    session_id: str  # always complete
    observed_at: float
    status: str | None = None  # None: liveness signal only
    ended: bool = False
    tool: str | None = None
    project: str | None = None  # folder name, never a full path
    subagents: int = 0
    pid: int | None = None  # internal, never published
    pid_started_at: float | None = None  # detects reused PIDs
    task_id: str | None = None  # explicit binding

    def __post_init__(self) -> None:
        if not valid_session_id(self.session_id):
            raise ValueError("invalid or truncated session id")


@dataclass(frozen=True)
class ExternalTask:
    externalId: str  # noqa: N815 - wire name
    title: str
    status: str
    engine: str | None
    projects: tuple[tuple[str, str | None], ...]
    tags: tuple[str, ...]
    url: str | None
    last_edited_at: str


# --------------------------------------------------------------------------
# Schema loading and validation
# --------------------------------------------------------------------------

def schema_names() -> list[str]:
    """Names of the bundled schemas, e.g. ``task`` for ``task.schema.json``."""
    return sorted(p.name[: -len(".schema.json")] for p in CONTRACTS_DIR.glob("*.schema.json"))


def load_schema(name: str) -> dict[str, Any]:
    path = CONTRACTS_DIR / f"{name}.schema.json"
    if not path.is_file():
        raise ContractError(f"unknown schema: {name}")
    return json.loads(path.read_text(encoding="utf-8"))


def _format_checker() -> Any:
    from jsonschema import FormatChecker

    checker = FormatChecker()

    @checker.checks("date-time", raises=ValueError)
    def _date_time(value: object) -> bool:  # noqa: ANN202
        if not isinstance(value, str):
            return True
        if _DATETIME_RE.fullmatch(value) is None:
            raise ValueError("date-time must be ISO 8601 UTC (Z)")
        datetime.fromisoformat(value)
        return True

    return checker


def _registry() -> Any:
    from referencing import Registry, Resource

    resources = []
    for name in schema_names():
        schema = load_schema(name)
        resources.append((schema["$id"], Resource.from_contents(schema)))
    return Registry().with_resources(resources)


_CACHE: dict[str, Any] = {}


def validator(name: str) -> Any:
    """A Draft 2020-12 validator for ``name`` that resolves ``cav3:*`` refs."""
    if name not in _CACHE:
        from jsonschema import Draft202012Validator

        _CACHE[name] = Draft202012Validator(
            load_schema(name), registry=_registry(), format_checker=_format_checker()
        )
    return _CACHE[name]


def check_schema(name: str) -> None:
    """Raise if the schema itself is not valid against its metaschema."""
    from jsonschema import Draft202012Validator
    from jsonschema.exceptions import SchemaError

    try:
        Draft202012Validator.check_schema(load_schema(name))
    except SchemaError as exc:
        raise ContractError(f"{name}: invalid schema: {exc.message}") from exc


def validation_errors(name: str, instance: object) -> list[str]:
    errors = sorted(validator(name).iter_errors(instance), key=lambda e: list(map(str, e.path)))
    return [f"{'/'.join(map(str, e.path)) or '<root>'}: {e.message}" for e in errors]


def is_valid(name: str, instance: object) -> bool:
    return validator(name).is_valid(instance)


def assert_valid(name: str, instance: object) -> None:
    errors = validation_errors(name, instance)
    if errors:
        raise ContractError(f"{name}: " + "; ".join(errors[:5]))


def load_and_validate(name: str, path: str | Path) -> Any:
    """Read a JSON file and validate it against schema ``name``."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    assert_valid(name, data)
    return data
