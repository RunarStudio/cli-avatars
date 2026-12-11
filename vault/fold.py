"""SECOND-BRAIN.1 phase 6: folding repeated memory lines into theme notes, and the capped memory block. No Tk.

Two learning lines share a theme with the same ``#tag`` or at least 60 % of their words (lower case, no accents,
punctuation or stop-words). 3+ lines from 2+ sources fold into ``Memory/Themes/<theme>.md`` (one line ×N); the
originals move to ``4-Archive/folded/<theme>.md``. 40-60 % matches are only suggested. Undo = delete the theme note:
the next run puts the lines back where they were, byte for byte, and that theme is not folded again.
"""

from __future__ import annotations

import json
import os
import re
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

from events import sanitize_text
from redaction import redact
from vault import layout

MEMORY = f"{layout.RESOURCES}/Memory"
LEARNINGS, THEMES = f"{MEMORY}/Learnings", f"{MEMORY}/Themes"
FOLDED = f"{layout.ARCHIVE}/folded"
STATE = f"{layout.APP}/fold.json"
SAME, SUGGEST, MIN_LINES, MIN_SOURCES = 0.6, 0.4, 3, 2
BLOCK_CAP = 1500
STOP = frozenset(
    "a an the and or but of to in on at by for from with before after is are was be it its this that as into "
    "el la los las un una unos unas y o de del al en con por para que es son se lo su sus".split())
_TRAILER = re.compile(r"\s*\((?:learning|decision|todo|idea)\b[^()]*\)\s*$")
_LINK = re.compile(r"\[\[([^\]]+)\]\]")
_DATE = re.compile(r"\b(\d{4}-\d{2}-\d{2})\b")
_TAG = re.compile(r"(?<!\w)#([a-z0-9][a-z0-9_-]*)")


@dataclass
class Line:
    file: str
    at: int
    raw: str
    text: str
    source: str
    day: str
    tag: str
    words: frozenset


@dataclass
class Theme:
    name: str
    lines: list = field(default_factory=list)


@dataclass
class Plan:
    themes: list
    suggested: list


def _plain(text: str) -> str:
    folded = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in folded if not unicodedata.combining(c))


def tokens(text: str) -> list[str]:
    return [w for w in re.findall(r"[a-z0-9]+", _TAG.sub(" ", _plain(text))) if w not in STOP]


def words(text: str) -> set[str]:
    return set(tokens(text))


def similar(a: str, b: str) -> float:
    return _score(frozenset(words(a)), frozenset(words(b)))


def lines(root: Path | str) -> list[Line]:
    """The ``- `` lines of ``Memory/Learnings/*.md``, in file then line order."""
    root, out = Path(root), []
    for path in sorted((root / LEARNINGS).glob("*.md")):
        rel = path.relative_to(root).as_posix()
        for at, raw in enumerate(_read(path).splitlines(keepends=True)):
            if not raw.startswith("- "):
                continue
            text = _TRAILER.sub("", raw[2:].rstrip("\r\n"))
            link, day, tag = _LINK.search(raw), _DATE.search(raw[2:].rsplit("(", 1)[-1]), _TAG.search(_plain(text))
            out.append(Line(rel, at, raw, text, link.group(1) if link else rel, day.group(1) if day else "",
                            tag.group(1) if tag else "", frozenset(words(text))))
    return out


def plan(root: Path | str) -> Plan:
    """What a fold would do: themes to write and ``(line, like)`` suggestions; changes nothing."""
    skip = set(_state(root)["skip"])
    groups: list[list[Line]] = []
    suggested = []
    for line in lines(root):
        home = next((g for g in groups if line.tag and g[0].tag == line.tag), None) if line.tag else None
        best = 0.0
        if home is None and not line.tag:
            for group in (g for g in groups if not g[0].tag):
                score = _score(line.words, group[0].words)
                if score >= SAME:
                    home = group
                    break
                if score >= SUGGEST and score > best:
                    best, like = score, group[0].text
        if home is not None:
            home.append(line)
            continue
        groups.append([line])
        if best:
            suggested.append((line.text, like))
    themes = []
    for group in groups:
        name = group[0].tag or layout.slug("-".join(tokens(group[0].text)[:3]))
        if len(group) >= MIN_LINES and len({g.source for g in group}) >= MIN_SOURCES and name not in skip:
            themes.append(Theme(name, group))
    return Plan(themes, suggested)


def _score(a: frozenset, b: frozenset) -> float:
    return len(a & b) / max(len(a), len(b)) if a and b else 0.0


def apply(root: Path | str, todo: Plan) -> int:
    """Write the theme notes, move their lines to ``4-Archive/folded/``; the number of lines folded."""
    root = Path(root)
    state = _state(root)
    gone: dict[str, set[int]] = {}
    for theme in todo.themes:
        name = _free(root, theme.name)
        days = sorted(g.day for g in theme.lines if g.day)
        sources = sorted({g.source for g in theme.lines})
        head = (f"---\ntype: theme\ncovers: {theme.name}\ncount: {len(theme.lines)}\nfirst: {days[0] if days else ''}\n"
                f"last: {days[-1] if days else ''}\nsources: [{', '.join(json.dumps(f'[[{s}]]') for s in sources)}]\n"
                f"---\n- {theme.lines[0].text} ×{len(theme.lines)}\n")
        _write(root / THEMES / f"{name}.md", head)
        _write(root / FOLDED / f"{name}.md", f"# Folded into [[Themes/{name}]]\n\n" + "".join(
            g.raw if g.raw.endswith("\n") else g.raw + "\n" for g in theme.lines))
        state["themes"][name] = [[g.file, g.at, g.raw] for g in theme.lines]
        for g in theme.lines:
            gone.setdefault(g.file, set()).add(g.at)
    for rel, ats in gone.items():
        kept = [raw for at, raw in enumerate(_read(root / rel).splitlines(keepends=True)) if at not in ats]
        _write(root / rel, "".join(kept))
    if todo.themes:
        _save(root, state)
    return sum(len(t.lines) for t in todo.themes)


def undo_deleted(root: Path | str) -> list[str]:
    """Themes whose note was deleted: their lines back in place, the archive file removed, never folded again."""
    root = Path(root)
    state = _state(root)
    undone = [name for name in sorted(state["themes"]) if not (root / THEMES / f"{name}.md").exists()]
    by_file: dict[str, list] = {}
    for name in undone:
        for rel, at, raw in state["themes"].pop(name):
            by_file.setdefault(rel, []).append((at, raw))
    # a line goes back above the lines of themes still folded, all undone lines of a file in their first order
    folded: dict[str, list] = {}
    for rows in state["themes"].values():
        for rel, at, _raw in rows:
            folded.setdefault(rel, []).append(at)
    for rel, items in by_file.items():
        have = _read(root / rel).splitlines(keepends=True) if (root / rel).exists() else []
        for at, raw in sorted(items):
            have.insert(at - sum(1 for other in folded.get(rel, ()) if other < at), raw)
        _write(root / rel, "".join(have))
    for name in undone:
        (root / FOLDED / f"{name}.md").unlink(missing_ok=True)
        state["skip"] = sorted({*state["skip"], name})
    if undone:
        _save(root, state)
    return undone


def block_lines(root: Path | str) -> list[str]:
    """The memory lines the context gets: each theme as one line ×N, then the learnings, sanitised and redacted."""
    root, out = Path(root), []
    for path in sorted((root / THEMES).glob("*.md")):
        out += [raw[2:].strip() for raw in _read(path).splitlines() if raw.startswith("- ")]
    out += [line.text for line in lines(root)]
    return [s for s in (sanitize_text(redact(_LINK.sub(lambda m: m.group(1), t)), 200) for t in out) if s]


def block(root: Path | str, cap: int = BLOCK_CAP) -> str:
    """The memory block, at most ``cap`` characters, cut at a line end."""
    text = "\n".join(block_lines(root))
    if len(text) <= cap:
        return text
    cut = text.rfind("\n", 0, cap + 1)
    return text[:cut] if cut > 0 else text[:cap]


def _free(root: Path, name: str) -> str:
    for n in range(1, 100):
        taken = f"{name}-{n}" if n > 1 else name
        if not (root / THEMES / f"{taken}.md").exists() and not (root / FOLDED / f"{taken}.md").exists():
            return taken
    raise OSError("no free theme name")


def _state(root: Path | str) -> dict:
    try:
        data = json.loads((Path(root) / STATE).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        data = {}
    data = data if isinstance(data, dict) else {}
    return {"themes": data.get("themes") if isinstance(data.get("themes"), dict) else {},
            "skip": data.get("skip") if isinstance(data.get("skip"), list) else []}


def _save(root: Path, state: dict) -> None:
    _write(root / STATE, json.dumps(state, indent=2, ensure_ascii=False) + "\n")


def _read(path: Path) -> str:
    return path.read_bytes().decode("utf-8", errors="replace")


def _write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + ".tmp")
    temp.write_bytes(text.encode("utf-8"))
    os.replace(temp, path)
