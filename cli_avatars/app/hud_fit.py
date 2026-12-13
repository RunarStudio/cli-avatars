"""ROOM-ALIGN: each frame's nameplates are seated clear of the room titles (``nameplates.seat_inside``)."""

from __future__ import annotations

from cli_avatars.app.nameplates import seat_inside


def seat(book, scene, settled, spots, dragging) -> None:
    """This frame's nameplates, seated clear of the room titles."""
    from cli_avatars.app.room_title import boxes

    seat_inside(scene, settled, spots, book.app._inside, dragging, boxes(book, scene))
