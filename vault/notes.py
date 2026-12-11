"""VAULT.1: one .md note = YAML-style frontmatter + body. Round-trip keeps unknown keys and their text. No Tk.

Only flat ``key: value`` lines are understood (text, numbers, true/false, ``[a, b]`` and ``- item`` lists); any other
block is kept as written and given back unchanged. A key whose value did not change is dumped byte for byte.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field

_KEY = re.compile(r"^([A-Za-z_][A-Za-z0-9_-]*):(?:[ \t]+(.*?))?[ \t]*$")
_PLAIN = re.compile(r"^[A-Za-z0-9_./@()+-][A-Za-z0-9 _./@()+,'-]*$")
_ITEM = re.compile(r'\s*("(?:[^"\\]|\\.)*"|\'(?:[^\']|\'\')*\'|[^,]+)')
_UNSET = object()


@dataclass
class Note:
    """``meta`` is edited freely; ``body`` is the text after the frontmatter."""

    meta: dict = field(default_factory=dict)
    body: str = ""
    _blocks: list = field(default_factory=list, repr=False)
    _newline: str = field(default="\n", repr=False)


def load(text: str) -> Note:
    """A note from its text. A file with no closed ``---`` frontmatter is all body."""
    lines = text.splitlines(keepends=True)
    if not lines or lines[0].rstrip("\r\n") != "---":
        return Note(body=text)
    end = next((i for i in range(1, len(lines)) if lines[i].rstrip("\r\n") == "---"), None)
    if end is None:
        return Note(body=text)
    newline = "\r\n" if lines[0].endswith("\r\n") else "\n"
    blocks: list = [[None, ""]]
    for line in lines[1:end]:
        found = _KEY.match(line.rstrip("\r\n"))
        if found and not line[:1].isspace():
            blocks.append([found.group(1), line])
        elif line[:1].isspace() or line.startswith("- "):
            blocks[-1][1] += line
        else:
            blocks.append([None, line])
    meta, kept = {}, []
    for key, raw in blocks:
        if key is None:
            kept.append((None, raw, _UNSET))
            continue
        value = _parse(raw)
        if key not in meta:
            meta[key] = value
        kept.append((key, raw, value))
    return Note(meta=meta, body="".join(lines[end + 1:]), _blocks=kept, _newline=newline)


def dump(note: Note) -> str:
    """The note's text: unchanged keys as read, changed keys rewritten in place, new keys at the end."""
    if not note.meta and not note._blocks:
        return note.body
    nl, seen = note._newline, set()
    out = ["---" + nl]
    for key, raw, value in note._blocks:
        if key is None:
            out.append(raw)
        elif key in note.meta and key not in seen:
            seen.add(key)
            out.append(raw if _same(note.meta[key], value) else _render(key, note.meta[key], nl))
    out += [_render(key, value, nl) for key, value in note.meta.items() if key not in seen]
    return "".join(out) + "---" + nl + note.body


def _same(now: object, was: object) -> bool:
    return was is not _UNSET and type(now) is type(was) and now == was


def _parse(raw: str) -> object:
    """A block's value: text, int, bool, list of text; a block it does not understand stays its raw text."""
    first, *rest = raw.splitlines()
    value = (_KEY.match(first).group(2) or "")
    rest = [r for r in rest if r.strip()]
    if not value and rest and all(r.lstrip().startswith("- ") for r in rest):
        return [_scalar(r.lstrip()[2:].strip()) for r in rest]
    if rest:
        return raw
    if value.startswith("[") and value.endswith("]"):
        inner = value[1:-1].strip()
        return [_scalar(part.strip()) for part in _ITEM.findall(inner)] if inner else []
    return _scalar(value)


def _scalar(value: str) -> object:
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
        if value[0] == '"':
            try:
                return json.loads(value)
            except ValueError:
                return value[1:-1]
        return value[1:-1].replace("''", "'")
    if value in ("true", "false"):
        return value == "true"
    if re.fullmatch(r"-?\d{1,15}", value):
        return int(value)
    return value


def _render(key: str, value: object, nl: str) -> str:
    if isinstance(value, list):
        return f"{key}: [{', '.join(_text(v, ',[]') for v in value)}]{nl}"
    return f"{key}: {_text(value)}{nl}".replace(": " + nl, ":" + nl)


def _text(value: object, avoid: str = "") -> str:
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int):
        return str(value)
    value = "" if value is None else str(value)
    if value == "" or not _PLAIN.match(value) or any(c in value for c in avoid) or value in ("true", "false") \
            or re.fullmatch(r"-?\d+", value):
        return json.dumps(value, ensure_ascii=False) if value else ""
    return value
