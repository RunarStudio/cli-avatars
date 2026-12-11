"""SECOND-BRAIN.1 phase 7: the Obsidian kit, a CSS snippet and task, person and theme templates; no plugin. No Tk.

Written only when you press the button (or run ``install``), and only files that do not exist yet: an existing
``.obsidian`` file is never touched, so a 2nd run changes 0 bytes. With no ``appearance.json`` yet the snippet is
switched on; otherwise turn it on in Obsidian, Settings > Appearance > CSS snippets.
"""

from __future__ import annotations

import json
from pathlib import Path

TEMPLATES = "3-Resources/Templates"

CSS = """/* CLI Avatars kit: the dungeon palette on task, person and theme notes. */
body {
  --cli-gold: #ffcf4a;
  --cli-ink: #e8e6f4;
  --cli-dim: #9a98b8;
  --cli-card: #1b1524;
}
.theme-dark {
  --background-primary: #141018;
  --background-secondary: var(--cli-card);
  --text-normal: var(--cli-ink);
  --text-muted: var(--cli-dim);
}
.markdown-rendered h1, .markdown-source-view .cm-header-1 { color: var(--cli-gold); letter-spacing: 0.04em; }
.markdown-rendered h2, .markdown-source-view .cm-header-2 { border-bottom: 1px solid var(--cli-gold); }
.cm-hashtag, a.tag { color: #141018; background: var(--cli-gold); border-radius: 3px; padding: 0 4px; }
.metadata-container { border-left: 3px solid var(--cli-gold); padding-left: 8px; }
.task-list-item-checkbox:checked { accent-color: #7dff8a; }
"""

TASK = """---
type: task
title: "{{title}}"
status: todo
created: {{date}}
next:
waiting:
tags: []
---
# {{title}}

"""

PERSON = """---
type: person
name: "{{title}}"
role:
---
# {{title}}

## Notes
"""

THEME = """---
type: theme
covers:
count: 0
first: {{date}}
last: {{date}}
sources: []
---
# {{title}}

"""


def files(fresh: bool) -> dict[str, str]:
    """Relative path -> text; ``fresh`` (no ``.obsidian`` settings yet) adds the settings that point at the kit."""
    out = {".obsidian/snippets/cli-avatars.css": CSS, f"{TEMPLATES}/task.md": TASK,
           f"{TEMPLATES}/person.md": PERSON, f"{TEMPLATES}/theme.md": THEME}
    if fresh:
        out[".obsidian/appearance.json"] = json.dumps({"enabledCssSnippets": ["cli-avatars"]}, indent=2) + "\n"
        out[".obsidian/templates.json"] = json.dumps({"folder": TEMPLATES}, indent=2) + "\n"
    return out


def install(root: Path | str) -> list[str]:
    """Write the kit files that are missing; the relative names written."""
    root = Path(root)
    made = []
    for name, text in files(not (root / ".obsidian").exists()).items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            with open(path, "x", encoding="utf-8", newline="\n") as handle:
                handle.write(text)
        except FileExistsError:
            continue
        made.append(name)
    return made
