"""DUNGEON-MAP.7 on the Dungeon floor: each biome room's animated layer and its sound.

``paint`` runs inside ``LifeView.paint`` (so not while the Dungeon is minimized) and changes one canvas image per
biome room when the loop steps, ``FX_HZ`` times a second; between steps it writes nothing. Sound, as the Forja's:
only while the pointer is over the room (the cues' own switch mutes it): the wind once a loop, the owl every third.
"""

from __future__ import annotations

from cli_avatars.app import biome, cues, grave_art

TAG = "biome-fx"
FX_HZ = 6
ART = {grave_art.NAME: grave_art}
WIND, OWL = 0, 20  # loop steps


def key(room: dict, now: float, scale: int) -> tuple:
    """The layer's image for ``room`` at ``now``: its art's spec, its step."""
    return ("biome", biome.spec(room), int(now * FX_HZ) % ART[room[biome.KEY]].LOOP, scale)


def image(found: tuple):
    """The layer image of a ``key``."""
    return ART[found[1][0]].fx(found[1], found[2])


def beat(memo, app, name: str, now: float, hover: bool) -> None:
    """The room's sound at a new step, only while the pointer is over it."""
    loop = grave_art.LOOP
    step, steps = int(now * FX_HZ) % loop, getattr(memo, "_biome_steps", None)
    if steps is None:
        steps = memo._biome_steps = {}
    if steps.get(name) == step:
        return
    steps[name] = step
    if not hover:
        return
    if step == WIND:
        cues.play(app, "grave-wind")
    elif step == OWL and int(now * FX_HZ) // loop % 3 == 0:
        cues.play(app, "grave-owl")


def paint(view, scene, painter, now: float, keep: set) -> None:
    """Lay a layer over each biome room; ``view`` is the ``LifeView`` whose image cache it shares."""
    rooms, corner = biome.rooms(painter.layout), painter._corner()
    if not rooms or corner is None:
        return
    scale = max(1, int(painter._scale))
    over = getattr(getattr(view.book, "_room_tip", None), "room", None)
    for room in rooms:
        art = ART[room[biome.KEY]]
        x, y = art.box_at(room)[:2]
        name = f"biome:{room['name']}"
        keep.add(name)
        view._image(scene, name, key(room, now, scale), (corner[0] + x * scale, corner[1] + y * scale), TAG)
        beat(view, view.app, room["name"], now, over == room["name"])
