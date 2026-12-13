"""LEFT-COL: an orchestrator whose last run crashed or ended in an error puts the talk sprite's warn mark beside its
room's title, where the left column's orchestrator row used to show it. No Tk.

Read at most every ``READ_S``; one canvas image per marked room, moved only when its title moves.
"""

from __future__ import annotations

import sys

from cli_avatars.app import still

TAG = "room-warn"
READ_S = 1.0
CELL = 9  # px of the warn cell in Sprites/talk/icons.png
SIZE = 3  # the mark is SIZE cells wide, about a title letter's height
GAP = 4  # px between the mark and the title, at 1x


def warned(agents, room_of) -> set[str]:
    """Rooms of the top-level sessions whose last run failed (``rooms.needs_warn``); ``room_of(agent_id)``."""
    from rooms import build_rooms

    return {room for card in build_rooms(agents, 0.0) if card.warn and (room := room_of(card.agent_id))}


def paint(book, scene, hall, now: float) -> None:
    try:
        _marks(book).paint(book, scene, hall, now)
    except Exception:
        return


def _marks(book) -> "Marks":
    found = getattr(book, "_room_warn", None)
    if found is None:
        found = book._room_warn = Marks()
    return found


class Marks:
    def __init__(self) -> None:
        self.rooms: set[str] = set()
        self._read = float("-inf")
        self._items: dict[str, int] = {}
        self._photos: dict[int, object] = {}

    def paint(self, book, scene, hall, now: float) -> None:
        tk = sys.modules.get("tkinter")
        if tk is None or not isinstance(scene, tk.Canvas):
            return
        if now - self._read >= READ_S:
            self._read = now
            self.rooms = self._rooms(book.app, scene, hall)
        titles = getattr(getattr(book, "_room_titles", None), "_items", None) or {}
        for name in [n for n in self._items if n not in self.rooms or n not in titles]:
            scene.delete(self._items.pop(name))
        if not self.rooms:
            return
        scale = max(1, int(getattr(scene._rooms_painter, "_scale", 1) or 1))
        photo = self._photo(scene, scale)
        for name in self.rooms:
            box = scene.bbox(titles[name]) if name in titles else None
            if not box:
                continue
            # the title is sheared half a pixel down per pixel right: its first letter sits at the box's top
            x, y = box[0] - GAP * scale, box[1] + (box[3] - box[1] - (box[2] - box[0]) // 2) // 2
            item = self._items.get(name)
            if item is None or not scene.find_withtag(item):
                self._items[name] = scene.create_image(x, y, image=photo, anchor="e", tags=(TAG,), state="disabled")
            else:
                if scene.itemcget(item, "image") != str(photo):
                    scene.itemconfigure(item, image=photo)
                still.move(scene, item, x, y)

    def _rooms(self, app, scene, hall) -> set[str]:
        from cli_avatars.app.session_rooms import bound_room

        agents = app.scanner.get_agents()
        if not isinstance(agents, dict) or hall.plan() is None:
            return set()
        layout = scene._rooms_painter.layout
        by_id = {str(getattr(agent, "agent_id", key)): agent for key, agent in agents.items()}
        inside = getattr(app, "_inside", {})

        def room_of(aid: str) -> str | None:
            return hall.room_of(aid) if aid in inside else bound_room(layout, by_id.get(aid))

        return warned(agents, room_of)

    def _photo(self, scene, scale: int):
        found = self._photos.get(scale)
        if found is None:
            from PIL import ImageTk

            from rooms import warn_icon

            found = self._photos[scale] = ImageTk.PhotoImage(warn_icon(SIZE * CELL * scale), master=scene)
        return found
