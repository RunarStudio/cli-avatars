"""NO-FLOAT: no boxes float over the Dungeon map; hovering a room or an avatar shows one parchment tip instead.

The tip says what the door sign, its tier chip, the counts plaque and the repo badge used to: the room's topic,
doing card and note, the model, who and what is behind its door, and the repos its agents work in. One canvas
item, changed in place only when the hovered room or its words change; the words are read at most every
``READ_S``. The cards also live in the Kanban window.
"""

from __future__ import annotations

import sys

import text_fonts as fonts
from cli_avatars.app import art_words as words
from cli_avatars.app import door_counts, forge, still
from cli_avatars.app.throne_px import Buf, t35, to_image, tone

TAG = "room-tip"
READ_S = 2.0
OFFSET = (16, 20)
PARCHMENT, PARCH_LO, PARCH_INK, HEAD, AMBER, SEAL = "#ead9b0", "#b89868", "#3a2616", "#7a4a20", "#a85a00", "#c0283c"


def room_lines(title: str, sign: tuple[str, str, str] | None, model: str, counts: dict, repos: list[str]) -> list[str]:
    """The tip's lines: the sign (topic, doing card, note) or the room's name, the model, the counts, the repos."""
    lines = [text for text in sign if text] if sign else [title]
    lines += [model] if model else []
    lines += door_counts.breakdown(counts)
    lines += [f"repo{'s' if len(repos) > 1 else ''}: {', '.join(repos)}"] if repos else []
    return lines


def tip_image(lines: list[str], amber: bool, scale: int = 1):
    """The parchment at ``scale``; the note turns amber while a card is blocked, waiting decisions red."""
    inks = [HEAD] + [PARCH_INK] * (len(lines) - 1)
    if amber and len(lines) > 2:
        inks[2] = AMBER
    inks = [SEAL if text.endswith("on you") else ink for text, ink in zip(lines, inks, strict=True)]
    if fonts.readable():
        body, head = words.face(8), words.face(8, bold=True)
        step = words.line(body)
        room = max(words.width(text, head if n == 0 else body) for n, text in enumerate(lines))
        image = words.up(to_image(_parchment(words.cells(room, scale) + 12, words.cells(len(lines) * step, scale) + 8)),
                         scale)
        for n, text in enumerate(lines):
            words.write(image, 6 * scale, 4 * scale + n * step, text, inks[n], head if n == 0 else body, box=step)
        return image
    from cli_avatars.app.throne_model import label

    lines = [label(text, 40) for text in lines]
    b = _parchment(max(len(text) for text in lines) * 4 - 1 + 12, 8 + len(lines) * 8)
    for n, text in enumerate(lines):
        t35(b, 6, 5 + n * 8, text, inks[n])
    return words.up(to_image(b), scale)


def _parchment(width: int, height: int) -> Buf:
    b = Buf(width, height)
    b.rect(1, 0, width - 2, b.h, PARCH_LO)
    b.rect(0, 1, width, b.h - 2, PARCH_LO)
    b.rect(1, 1, width - 2, b.h - 2, PARCHMENT)
    b.rect(2, b.h - 3, width - 4, 1, tone(PARCHMENT, 0.88))
    return b


def tip_for(book) -> "Tip":
    found = getattr(book, "_room_tip", None)
    if found is None:
        found = book._room_tip = Tip()
    return found


def paint(book, scene, hall, now: float) -> None:
    try:
        tip_for(book).paint(book, scene, hall, now)
    except Exception:
        return


class Tip:
    def __init__(self) -> None:
        self.room: str | None = None
        self.lines: list[str] = []
        self._amber = False
        self._at: tuple[int, int] | None = None
        self._bound = None
        self._read: tuple[str | None, float] = (None, float("-inf"))
        self._item: int | None = None
        self._key: tuple | None = None
        self._photos: dict[tuple, object] = {}

    def paint(self, book, scene, hall, now: float) -> None:
        tk = sys.modules.get("tkinter")
        if tk is None or not isinstance(scene, tk.Canvas):
            return
        if self._bound is not scene:
            self._bound = scene
            scene.bind("<Motion>", lambda e: setattr(self, "_at", (e.x, e.y)), add="+")
            scene.bind("<Leave>", lambda _e: setattr(self, "_at", None), add="+")
        self.room = self._under(book.app, scene, hall)
        if self.room is None:
            self._hide(scene)
            return
        if self._read[0] != self.room or now - self._read[1] >= READ_S:
            self.lines, self._amber = self._words(book, scene, hall, self.room)
            self._read = (self.room, now)
        scale = max(1, int(getattr(scene._rooms_painter, "_scale", 1) or 1))
        key = (tuple(self.lines), self._amber, max(2, scale), fonts.current())
        photo = self._photo(scene, key)
        x, y = self._spot(scene, photo.width(), photo.height())
        if self._item is None or not scene.find_withtag(self._item):
            self._item = scene.create_image(x, y, image=photo, anchor="nw", tags=(TAG,), state="disabled")
        else:
            if self._key != key:
                scene.itemconfigure(self._item, image=photo)
            still.move(scene, self._item, x, y)
        self._key = key
        scene.after_idle(still.lift, scene, TAG)  # after the frame's own idle raises (crypt, boss)

    def _under(self, app, scene, hall) -> str | None:
        """The room under the pointer: an avatar's room first, else the floor's; never a corridor."""
        if self._at is None or getattr(getattr(app, "dungeon", None), "_center", "dungeon") != "dungeon":
            return None
        plan = hall.plan()
        if plan is None:
            return None
        x, y = self._at
        from cli_avatars.app import avatar_bar_view

        if avatar_bar_view.covers(app, x, y):
            return None
        inside = getattr(app, "_inside", {})
        hits = [aid for aid, av in inside.items() if av.x <= x <= av.x + av.aw and av.y <= y <= av.y + av.ah]
        name = hall.room_of(max(hits, key=lambda aid: inside[aid].y)) if hits else None
        if name is None:
            tile = scene._rooms_painter.to_tile(x, y)
            name = plan.room_at(*tile) if tile is not None else None
        floor = plan.floor(name or "")
        return name if floor is not None and not floor.corridor else None

    def _words(self, book, scene, hall, name: str) -> tuple[list[str], bool]:
        from cli_avatars.app import door_signs, repo_badge, repos_live
        from cli_avatars.app.orch_rooms import door_sign

        app, layout = book.app, scene._rooms_painter.layout
        room = next((r for r in (layout or {}).get("rooms") or [] if isinstance(r, dict) and r.get("name") == name), {})
        if room.get("kind") == forge.KIND:
            from cli_avatars.app import forge_view

            lines = forge_view.tip(app, getattr(book, "_now", None))
            return lines, lines != list(forge.TIP)
        directory = getattr(app, "_chat_directory", None)
        directory = directory() if callable(directory) else None
        topic, sign, amber, model = room.get("session"), None, False, ""
        if topic:
            sign, amber = door_sign(topic, door_signs.signs_for(book).cards(app), raw=fonts.readable())
            chip = door_signs.tier_chips(layout, getattr(app, "config", None), directory).get(topic)
            model = dict(chip).get("label", "") if chip else ""
        counts = door_counts.zeros()
        if directory is not None:
            counts = door_counts.read(directory, layout, door_counts.session_rows(app)).rooms.get(name) or counts
        repos = repo_badge.badge_rooms(getattr(app, "_repo_seen", None) or {}, repos_live.folders(app), hall.room_of)
        return room_lines(name, sign, model, counts, repos.get(name, [])), amber

    def _spot(self, scene, width: int, height: int) -> tuple[int, int]:
        """Below and right of the pointer, flipped to stay inside the view."""
        x, y = self._at[0] + OFFSET[0], self._at[1] + OFFSET[1]
        view_w, view_h = scene.winfo_width(), scene.winfo_height()
        if x + width > view_w:
            x = max(0, self._at[0] - OFFSET[0] - width)
        if y + height > view_h:
            y = max(0, self._at[1] - OFFSET[1] - height)
        return int(x), int(y)

    def _hide(self, scene) -> None:
        if self._item is not None:
            scene.delete(self._item)
            self._item, self._key = None, None

    def _photo(self, scene, key: tuple):
        found = self._photos.get(key)
        if found is None:
            from PIL import ImageTk

            lines, amber, scale, _text = key
            found = self._photos[key] = ImageTk.PhotoImage(tip_image(list(lines), amber, scale), master=scene)
            for old in [k for k in self._photos if k != key][:-8]:
                self._photos.pop(old)
        return found
