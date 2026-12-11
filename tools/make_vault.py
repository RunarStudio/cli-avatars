"""VAULT.1 fixtures: a seeded vault with made-up projects, tasks and a journal, dated 2031.

    python tools/make_vault.py --preset small --seed 7 <folder under the temp dir>

The same preset and seed give the same bytes. It writes only under the system temp folder.
"""

from __future__ import annotations

import argparse
import random
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from vault import chatlog, layout, notes, store  # noqa: E402

WORDS = ("bike", "garden", "lantern", "shelf", "pantry", "kettle", "attic", "window", "fence", "orchard", "piano",
         "stove", "ladder", "quilt", "barrel", "compass", "harbor", "meadow", "pebble", "willow")
VERBS = ("fix", "paint", "sort", "plan", "clean", "measure", "order", "sketch", "mend", "label")
STATUSES = ("todo", "doing", "blocked", "review", "done")
# projects, tasks, resource notes
PRESETS = {"small": (3, 12, 20), "busy": (5, 100, 1000)}
DAY = "2031-03-14"


def make(folder: Path, preset: str = "small", seed: int = 7) -> dict:
    """Fill ``folder`` (a new or empty folder under the temp dir); counts of what was written."""
    folder = Path(folder).resolve()
    if Path(tempfile.gettempdir()).resolve() not in folder.parents:
        raise SystemExit("make_vault writes only under the system temp folder")
    if folder.exists() and any(folder.iterdir()):
        raise SystemExit("make_vault needs an empty folder")
    rng = random.Random(seed)
    projects, count, kept = PRESETS[preset]
    layout.create(folder)
    names = rng.sample(WORDS, projects)
    for name in names:
        ctx = notes.Note(meta={"type": "project", "goal": f"a tidy {name} by spring 2031", "done-when": "all tasks done"},
                         body=f"# {name.title()}\n\nMade-up project for tests.\n")
        store.write(folder / layout.PROJECTS / name / "CONTEXT.md", ctx, None)
    for n in range(count):
        project = names[n % projects]
        title = f"{rng.choice(VERBS).title()} the {rng.choice(WORDS)} {n + 1}"
        extra = {"due": f"2031-04-{1 + n % 28:02d}", "tags": [project, rng.choice(WORDS)]}
        if n % 4 == 0:
            extra["next"] = f"{rng.choice(VERBS)} it with a friend"
        store.new_task(folder, project, title, status=STATUSES[n % len(STATUSES)], **extra)
    for n in range(kept):
        word = rng.choice(WORDS)
        note = notes.Note(meta={"type": "note", "tags": [word]}, body=f"# {word.title()} note {n + 1}\n\nMade-up.\n")
        store.write(folder / layout.RESOURCES / "Notes" / f"{word}-{n + 1}.md", note, None)
    journal = layout.journal(folder, DAY)
    base = 1_931_241_600.0  # 2031-03-14 UTC
    chatlog.append(journal, "You", "What is open in the garden project?", when=base)
    chatlog.append(journal, "Claude", "Two tasks are open; the fence one is blocked.", when=base + 60)
    return {"projects": projects, "tasks": count, "notes": kept}


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--preset", choices=sorted(PRESETS), default="small")
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("folder")
    args = parser.parse_args(argv)
    made = make(Path(args.folder), args.preset, args.seed)
    print(f"vault: {made['projects']} projects, {made['tasks']} tasks, {made['notes']} notes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
