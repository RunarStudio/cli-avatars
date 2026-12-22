"""Static rules for V3 (layers, engine literals, personal data, id slicing).

Every rule takes the repo root and returns a list of ``Violation``. A
violation names the file, line and rule, and never the offending value.
Tests and ``check.py`` share these functions so both enforce the same thing.
"""

from __future__ import annotations

import ast
import getpass
import os
import re
import socket
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Iterator

# Engines are named only inside v3/adapters/<engine>/.
ENGINE_NAMES = ("claude", "grok", "cursor", "fleet", "manual")

FORBIDDEN_ALWAYS = frozenset({"tkinter", "_tkinter", "cli_avatars", "cli_avatars_emit", "cli_avatars_mcp"})
CORE_THIRD_PARTY_OK = frozenset({"jsonschema", "referencing"})
BINARY_SUFFIXES = frozenset({".png", ".jpg", ".jpeg", ".gif", ".ico", ".pyc", ".pyo"})


@dataclass(frozen=True)
class Violation:
    path: str
    line: int
    rule: str

    def __str__(self) -> str:
        return f"{self.path}:{self.line} [{self.rule}]"


# --------------------------------------------------------------------------
# File helpers
# --------------------------------------------------------------------------

def repo_root() -> Path:
    return Path(__file__).resolve().parents[2]


def _files(base: Path) -> Iterator[Path]:
    if not base.is_dir():
        return
    for path in sorted(base.rglob("*")):
        if path.is_file() and "__pycache__" not in path.parts and path.suffix not in BINARY_SUFFIXES:
            yield path


def _py_files(base: Path) -> Iterator[Path]:
    for path in _files(base):
        if path.suffix == ".py":
            yield path


def _rel(path: Path, root: Path) -> str:
    return path.relative_to(root).as_posix()


def _parse(path: Path) -> ast.Module | None:
    try:
        return ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    except (SyntaxError, UnicodeDecodeError):
        return None


def _module_name(path: Path, root: Path) -> list[str]:
    parts = list(path.relative_to(root).with_suffix("").parts)
    if parts[-1] == "__init__":
        parts.pop()
    return parts


# --------------------------------------------------------------------------
# Rule: layers
# --------------------------------------------------------------------------

def _import_targets(tree: ast.Module, module: list[str], is_package: bool) -> Iterator[tuple[int, str]]:
    """Yield ``(line, absolute dotted target)`` for every import."""
    package = module if is_package else module[:-1]
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                yield node.lineno, alias.name
        elif isinstance(node, ast.ImportFrom):
            if node.level:
                keep = len(package) - (node.level - 1)
                base = package[: max(keep, 0)]
                mod = ".".join([*base, *(node.module.split(".") if node.module else [])])
            else:
                mod = node.module or ""
            for alias in node.names:
                yield node.lineno, (mod if alias.name == "*" else f"{mod}.{alias.name}".lstrip("."))


def _v2_top_levels(root: Path) -> set[str]:
    """Top-level names of V2 code at the repo root (modules and packages)."""
    names: set[str] = set()
    for entry in root.iterdir():
        if entry.name.startswith(".") or entry.name in {"v3", "tests"}:
            continue
        if entry.is_file() and entry.suffix == ".py":
            names.add(entry.stem)
        elif entry.is_dir() and any(entry.glob("*.py")):
            names.add(entry.name)
    return names - set(sys.stdlib_module_names)


def _under(target: str, prefix: str) -> bool:
    return target == prefix or target.startswith(prefix + ".")


def layer_violations(root: Path) -> list[Violation]:
    """No Tk, no V2 imports; core stays pure; back reaches adapters only via registries."""
    out: list[Violation] = []
    v2 = _v2_top_levels(root)
    for path in _py_files(root / "v3"):
        tree = _parse(path)
        if tree is None:
            out.append(Violation(_rel(path, root), 1, "unparseable"))
            continue
        module = _module_name(path, root)
        layer = module[1] if len(module) > 1 else ""
        for line, target in _import_targets(tree, module, path.name == "__init__.py"):
            top = target.split(".")[0]
            where = _rel(path, root)
            if top in FORBIDDEN_ALWAYS:
                out.append(Violation(where, line, "layers:forbidden-import"))
            elif top in v2:
                out.append(Violation(where, line, "layers:imports-v2"))
            elif layer == "core":
                if top == "v3":
                    if not _under(target, "v3.core"):
                        out.append(Violation(where, line, "layers:core-imports-upper-layer"))
                elif top not in sys.stdlib_module_names and top not in CORE_THIRD_PARTY_OK:
                    out.append(Violation(where, line, "layers:core-not-stdlib"))
            elif layer == "back" and top == "v3":
                allowed = ("v3.core", "v3.back", "v3.adapters.registry", "v3.connectors.registry")
                if not any(_under(target, p) for p in allowed):
                    out.append(Violation(where, line, "layers:back-imports-concrete"))
    return out


# --------------------------------------------------------------------------
# Rule: no engine literals in the hub (core, back)
# --------------------------------------------------------------------------

_ENGINE_WORD = re.compile(r"(?<![a-z0-9])(" + "|".join(ENGINE_NAMES) + r")(?![a-z0-9])", re.IGNORECASE)


def _docstring_nodes(tree: ast.Module) -> set[int]:
    ids: set[int] = set()
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            body = node.body
            if body and isinstance(body[0], ast.Expr) and isinstance(body[0].value, ast.Constant):
                ids.add(id(body[0].value))
    return ids


def engine_literal_violations(root: Path) -> list[Violation]:
    out: list[Violation] = []
    for layer in ("core", "back"):
        for path in _py_files(root / "v3" / layer):
            tree = _parse(path)
            if tree is None:
                continue
            docs = _docstring_nodes(tree)
            where = _rel(path, root)
            for node in ast.walk(tree):
                text: str | None = None
                if isinstance(node, ast.Constant) and isinstance(node.value, str) and id(node) not in docs:
                    text = node.value
                elif isinstance(node, ast.Name):
                    text = node.id.replace("_", " ")
                elif isinstance(node, ast.Attribute):
                    text = node.attr.replace("_", " ")
                elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                    text = node.name.replace("_", " ")
                elif isinstance(node, ast.arg):
                    text = node.arg.replace("_", " ")
                if text and _ENGINE_WORD.search(text):
                    out.append(Violation(where, node.lineno, "engine-literal-in-hub"))
    return out


# --------------------------------------------------------------------------
# Rule: no id slicing
# --------------------------------------------------------------------------

_IDISH = re.compile(r"(?i)(^|[^a-z])(id|sid|session|key|uuid|token)([^a-z]|$)")


def id_slicing_violations(root: Path) -> list[Violation]:
    """Flag ``x[:8]`` and any short prefix slice (up to 16) of an id-like value."""
    out: list[Violation] = []
    for path in _py_files(root / "v3"):
        tree = _parse(path)
        if tree is None:
            continue
        for node in ast.walk(tree):
            if not (isinstance(node, ast.Subscript) and isinstance(node.slice, ast.Slice)):
                continue
            sl = node.slice
            lower_ok = sl.lower is None or (isinstance(sl.lower, ast.Constant) and sl.lower.value == 0)
            upper = sl.upper.value if isinstance(sl.upper, ast.Constant) else None
            if not (lower_ok and isinstance(upper, int) and not isinstance(upper, bool) and 1 <= upper <= 16):
                continue
            if upper == 8 or _IDISH.search(ast.unparse(node.value)):
                out.append(Violation(_rel(path, root), node.lineno, "id-slicing"))
    return out


# --------------------------------------------------------------------------
# Rule: no person / secrets / personal paths
# --------------------------------------------------------------------------

_SEP = r"[\\/]+"
_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("user-path-windows", re.compile(rf"[A-Za-z]:{_SEP}Users{_SEP}[\w.$-]", re.IGNORECASE)),
    ("user-path-home", re.compile(r"(?<![\w.])/home/[\w.-]")),
    ("user-path-mac", re.compile(r"(?<![\w.])/Users/[\w.-]")),
    ("email", re.compile(r"\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b")),
    ("tailnet-host", re.compile(r"\b[\w.-]+\.ts\.net\b", re.IGNORECASE)),
    ("token-form", re.compile(r"\b(?:ntn_[A-Za-z0-9]{8,}|secret_[A-Za-z0-9]{8,}|sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{16,})")),
)
_IPV4 = re.compile(r"(?<![\d.])(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?![\d.])")
_GENERIC_IDENTITIES = frozenset({"user", "users", "admin", "root", "test", "runner", "default", "home", "pc", "localhost"})


def data_dir(env: dict[str, str] | None = None) -> Path:
    env = os.environ if env is None else env
    if env.get("CAV3_HOME"):
        return Path(env["CAV3_HOME"])
    if env.get("LOCALAPPDATA"):
        return Path(env["LOCALAPPDATA"]) / "cli-avatars-v3"
    return Path(env.get("XDG_DATA_HOME") or (Path.home() / ".local" / "share")) / "cli-avatars-v3"


def _word_terms(env: dict[str, str] | None = None) -> list[tuple[str, str]]:
    """``(rule, term)`` pairs: runtime identity words and the optional denylist."""
    terms: list[tuple[str, str]] = []
    identities: list[str] = []
    for getter in (getpass.getuser, socket.gethostname, lambda: Path.home().name):
        try:
            identities.append(getter())
        except Exception:  # noqa: BLE001 - identity lookup is best effort
            continue
    for value in identities:
        value = value.strip().lower()
        if len(value) >= 3 and value not in _GENERIC_IDENTITIES:
            terms.append(("identity-word", value))
    deny = data_dir(env) / "denylist.txt"
    if deny.is_file():
        for raw in deny.read_text(encoding="utf-8", errors="ignore").splitlines():
            raw = raw.strip().lower()
            if raw and not raw.startswith("#"):
                terms.append(("denylist-term", raw))
    return terms


def person_violations(
    root: Path,
    extra_terms: Iterable[tuple[str, str]] = (),
    env: dict[str, str] | None = None,
) -> list[Violation]:
    out: list[Violation] = []
    words = [
        (rule, re.compile(rf"(?<![A-Za-z0-9]){re.escape(term)}(?![A-Za-z0-9])", re.IGNORECASE))
        for rule, term in [*_word_terms(env), *extra_terms]
    ]
    for base in (root / "v3", root / "tests" / "v3"):
        for path in _files(base):
            try:
                text = path.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                continue
            where = _rel(path, root)
            for lineno, line in enumerate(text.splitlines(), start=1):
                hits = {rule for rule, pat in _PATTERNS if pat.search(line)}
                hits |= {rule for rule, pat in words if pat.search(line)}
                for m in _IPV4.finditer(line):
                    a, b, c, d = (int(g) for g in m.groups())
                    if a == 100 and 64 <= b <= 127 and c <= 255 and d <= 255:
                        hits.add("tailnet-ip")
                for rule in sorted(hits):
                    out.append(Violation(where, lineno, rule))
    return out


# --------------------------------------------------------------------------
# Rule: contracts
# --------------------------------------------------------------------------

def contract_violations(root: Path) -> list[Violation]:
    """Schemas are valid; every shipped example validates; every schema has one."""
    from v3.core import models

    out: list[Violation] = []
    schemas = models.schema_names()
    for name in schemas:
        try:
            models.check_schema(name)
        except models.ContractError:
            out.append(Violation(f"v3/core/contracts/{name}.schema.json", 0, "contract:invalid-schema"))
    covered: set[str] = set()
    examples = root / "tests" / "v3" / "examples"
    for path in sorted(examples.glob("*.json")):
        name = path.name.split(".")[0]
        where = _rel(path, root)
        if name not in schemas:
            out.append(Violation(where, 0, "contract:example-without-schema"))
            continue
        covered.add(name)
        try:
            models.load_and_validate(name, path)
        except (models.ContractError, ValueError):
            out.append(Violation(where, 0, "contract:example-invalid"))
    for name in sorted(set(schemas) - covered):
        out.append(Violation(f"v3/core/contracts/{name}.schema.json", 0, "contract:no-example"))
    return out
