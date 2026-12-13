"""FORJA on the Dungeon floor: the animated layer, what a click on a piece does, the hammer's sound.

``paint`` runs inside ``LifeView.paint`` (so not while the Dungeon is minimized) and changes one canvas image when
the loop steps, ``FX_HZ`` times a second; between steps it writes nothing. The hammers sound on their hits only
while the pointer is over the Forja, so the room is quiet when nobody looks at it. ``act``: the forge opens the start
card (the boot check and the setup rows); the bellows and the lava start a short burst and their cue.
"""

from __future__ import annotations

import time

from cli_avatars.app import cues, forge, forge_art

TAG = "forge-fx"
FX_HZ = 8
_ACTS = {"forge:bellows": ("puff", "bellows"), "forge:embers": ("pop", "lava")}


def state(app) -> dict:
    """When the bellows puffed and the lava popped."""
    found = getattr(app, "_forge_state", None)
    if found is None:
        found = app._forge_state = {}
    return found


def frame(at: float | None, now: float) -> int:
    """The frame of a burst started ``at``, or -1 when there is none."""
    n = int((now - at) * FX_HZ) if at is not None else -1
    return n if 0 <= n < forge_art.BURST else -1


def key(now: float, bursts: dict, scale: int) -> tuple:
    """The layer's image at ``now``: its step and burst frames."""
    return ("forge", int(now * FX_HZ) % forge_art.STEPS, frame(bursts.get("puff"), now),
            frame(bursts.get("pop"), now), scale)


def act(app, name: str) -> bool:
    """A click on the forge, the bellows or the lava."""
    if name == "forge":
        from cli_avatars.app import start_card

        start_card.reopen(app)
        return True
    if name not in _ACTS:
        return False
    what, cue = _ACTS[name]
    state(app)[what] = getattr(getattr(app, "places", None), "_now", 0.0) or time.time()
    cues.play(app, cue)
    return True


def beat(memo, app, step: int, hover: bool) -> None:
    """Sound the hammer when the loop reaches a hit, once, and only while the pointer is over the room."""
    if step == getattr(memo, "_forge_step", None):
        return
    memo._forge_step = step
    if hover and step in forge_art.HITS:
        cues.play(app, forge_art.HITS[step])


def paint(view, scene, painter, now: float, keep: set) -> None:
    """Lay the layer over the Forja; ``view`` is the ``LifeView`` whose image cache it shares."""
    room, corner = forge.room(painter.layout), painter._corner()
    if room is None or corner is None:
        return
    scale = max(1, int(painter._scale))
    x, y = forge_art.box_at(room)[:2]
    found = key(now, state(view.app), scale)
    keep.add("forge")
    view._image(scene, "forge", found, (corner[0] + x * scale, corner[1] + y * scale), TAG)
    beat(view, view.app, found[1], getattr(getattr(view.book, "_room_tip", None), "room", None) == forge.NAME)
