"""RESOURCE-SAFETY: a run past the CLI cap waits in the runner's queue; the room chat says so and says when it starts.

Called right after ``RoomPane.started``. The check runs on the Tk thread through the pane's ``_after``; nothing here
starts a process, the runner does when a slot frees.
"""

from __future__ import annotations

from cli_avatars.app.chat_clis import NAMES

POLL_MS = 500


def show(pane, request, process, cap: int) -> None:
    """A queued run: one note with its place and the cap, then a note when it starts or leaves the queue."""
    if not getattr(process, "queued", False):
        return
    name = NAMES.get(request.cli, request.cli)
    pane._write(f"… {name} waits in the queue (#{process.position()}): {cap} CLI{'s' if cap != 1 else ''} already "
                "running. It starts by itself when one ends; Stop takes it out.\n", "note")
    pane._status(f"Queued #{process.position()} · starts when a CLI ends")
    pane._after(lambda: _watch(pane, process, name), POLL_MS)


def _watch(pane, process, name: str) -> None:
    if process.queued:
        pane._after(lambda: _watch(pane, process, name), POLL_MS)
    elif process.pid is not None:
        pane._write(f"… {name} started: a slot is free.\n", "note")
        pane._status("Running. Output is shown, never run.")
