"""FORJA on the Dungeon floor: the animated layer, the room's health, what a click does, its sounds.

``paint`` runs inside ``LifeView.paint`` (so not while the Dungeon is minimized) and changes one canvas image when
the loop steps, ``FX_HZ`` times a second; between steps it writes nothing. ``failing`` is the room's health: a boot
check that failed or timed out (the rows the forge's start card shows), a fire drill rung on the bell (``DRILL``
seconds), or ``CLI_AVATARS_FORGE_CHAOS=1`` to hold it. ``heat`` climbs to ``forge_art.HOT`` while it fails (the
room in chaos) and falls back to 0 once it passes. Sounds: the alarm rings once when the chaos starts; the hammers,
and in chaos the crackle and the bell, sound only while the pointer is over the Forja, as does the hiss when it
cools. ``act``: the forge opens the start card; the bellows and the lava start a short burst and their cue.
"""

from __future__ import annotations

import os
import time

from cli_avatars.app import cues, forge, forge_art

TAG = "forge-fx"
FX_HZ = 8
FLAG = "CLI_AVATARS_FORGE_CHAOS"
DRILL = 12.0
BAD = ("fail", "timeout")
# loop steps per level of heat, up and down
RISE, COOL = 2, 4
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


def failing(app, now: float) -> bool:
    """A boot check failed or timed out, a drill is on, or the flag holds the chaos."""
    if os.environ.get(FLAG) == "1" or now < state(app).get("drill", 0.0):
        return True
    checks = getattr(getattr(app, "_bootcheck_report", None), "checks", None) or ()
    return any(getattr(check, "status", "") in BAD for check in checks)


def _level(found: dict, now: float) -> int:
    if "since" not in found:
        return 0
    steps = int((now - found["since"]) * FX_HZ)
    if found["bad"]:
        return min(forge_art.HOT, found["from"] + 1 + steps // RISE)
    return -max(0, found["from"] - 1 - steps // COOL)


def heat(app, now: float) -> int:
    """0 healthy, 1..HOT in chaos, negative while cooling; the alarm rings when the chaos starts."""
    found = state(app)
    bad = failing(app, now)
    if bad != found.get("bad", False):
        found.update({"from": abs(_level(found, now)), "bad": bad, "since": now})
        if bad:
            cues.play(app, "alarm")
    return _level(found, now)


def tip(app, now: float | None = None) -> list[str]:
    """The room tip's lines: what the forge does, or that a start check failed."""
    return list(forge.TIP_BAD if failing(app, time.time() if now is None else now) else forge.TIP)


def crew_now(found: tuple) -> list:
    """The dwarves drawn by the layer image ``found`` (a ``key``)."""
    from cli_avatars.app import forge_crew

    return forge_crew.crew(found[1], found[4])


def key(now: float, bursts: dict, scale: int, level: int = 0) -> tuple:
    """The layer's image at ``now``: its step, burst frames and heat."""
    return ("forge", int(now * FX_HZ) % forge_art.LOOP, frame(bursts.get("puff"), now),
            frame(bursts.get("pop"), now), level, scale)


def act(app, name: str) -> bool:
    """A click on the forge, the bellows or the lava."""
    if name == "forge":
        from cli_avatars.app import start_card

        start_card.reopen(app)
        return True
    now = getattr(getattr(app, "places", None), "_now", 0.0) or time.time()
    if name == "forge:bell":
        state(app)["drill"] = now + DRILL
        return True
    if name not in _ACTS:
        return False
    what, cue = _ACTS[name]
    state(app)[what] = now
    cues.play(app, cue)
    return True


def beat(memo, app, step: int, hover: bool, level: int = 0) -> None:
    """The room's sound at a new step, only while the pointer is over it: hammers on their hits, the crackle and
    the bell in chaos, a hiss when it starts to cool."""
    was, memo._forge_heat = getattr(memo, "_forge_heat", 0), level
    if step == getattr(memo, "_forge_step", None):
        return
    memo._forge_step = step
    if not hover:
        return
    if level > 0:
        if step % 8 in (0, 4):
            cues.play(app, "crackle" if step % 8 else "alarm" if step % 16 == 0 else "crackle")
    elif was > 0:
        cues.play(app, "hiss")
    elif step % forge_art.STEPS in forge_art.HITS:
        cues.play(app, forge_art.HITS[step % forge_art.STEPS])


def paint(view, scene, painter, now: float, keep: set) -> None:
    """Lay the layer over the Forja; ``view`` is the ``LifeView`` whose image cache it shares."""
    room, corner = forge.room(painter.layout), painter._corner()
    if room is None or corner is None:
        return
    scale = max(1, int(painter._scale))
    x, y = forge_art.box_at(room)[:2]
    level = heat(view.app, now)
    found = key(now, state(view.app), scale, level)
    keep.add("forge")
    view._image(scene, "forge", found, (corner[0] + x * scale, corner[1] + y * scale), TAG)
    beat(view, view.app, found[1], getattr(getattr(view.book, "_room_tip", None), "room", None) == forge.NAME, level)
