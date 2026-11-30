"""CAMERA-FREE: the camera never locks on its own; a drag, scroll or zoom ends any follow or glide at once. No Tk."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tests"))

from cli_avatars.app import dungeon_nav, inside_roster, you_view  # noqa: E402
from cli_avatars.app.av_roster import USER_ID  # noqa: E402
from cli_avatars.app.dungeon_camera import EASE_S, Camera  # noqa: E402
from cli_avatars.app.dungeon_rooms import RoomsPainter  # noqa: E402
from cli_avatars.app.input import InputController  # noqa: E402
from test_dungeon_nav import _book, _look, _refresh, Clock  # noqa: E402

TICK = 0.1


class CameraRule(unittest.TestCase):
    """The one rule, on the camera alone."""

    def setUp(self):
        self.clock = Clock()
        self.camera = Camera(2, clock=self.clock)
        self.camera.view((400, 300), (1000, 700))

    def test_a_follow_steps_only_after_the_user_started_it(self):
        self.assertFalse(self.camera.trail(30, 10))
        self.assertEqual(self.camera.pan, (0, 0))
        self.camera.follow()
        self.assertTrue(self.camera.trail(30, 10))
        self.assertEqual(self.camera.pan, (30, 10))

    def test_drag_wheel_zoom_home_and_jumps_end_the_follow(self):
        verbs = {"drag": lambda c: c.move(5, 0), "wheel notch": lambda c: c.wheel(120, (500, 350)),
                 "touchpad tick": lambda c: c.wheel(10, (500, 350)), "zoom key": lambda c: c.zoom_by(-1),
                 "zoom at the limit": lambda c: c.zoom_by(9), "home": lambda c: c.home(),
                 "room jump": lambda c: c.jump((40, 20)), "glide": lambda c: c.glide((40, 20))}
        for name, verb in verbs.items():
            with self.subTest(name):
                self.camera.follow()
                verb(self.camera)
                self.assertFalse(self.camera.following())
                self.assertFalse(self.camera.trail(30, 10))

    def test_a_scroll_or_zoom_stops_a_running_glide_at_once(self):
        for name, verb in {"touchpad tick": lambda c: c.wheel(10, (500, 350)),
                           "zoom at the limit": lambda c: c.zoom_by(9)}.items():
            with self.subTest(name):
                self.camera.glide((120, 60))
                self.clock.t += EASE_S / 3
                self.camera.view((400, 300), (1000, 700))
                verb(self.camera)
                self.assertFalse(self.camera.moving())
                here = self.camera.pan
                self.clock.t += EASE_S
                self.camera.view((400, 300), (1000, 700))
                self.assertEqual(self.camera.pan, here)


class Floor(unittest.TestCase):
    """The keeper on the floor with the king: ticks run ``draw_inside`` as the frame loop does."""

    def setUp(self):
        self.clock = Clock()
        self.book, self.scene = _book(Camera(2, clock=self.clock))
        self.app = self.book.app
        data = tempfile.TemporaryDirectory()
        self.addCleanup(data.cleanup)
        self.app._chat_directory = lambda: Path(data.name)
        self.app._open_chat_for_avatar = lambda _av: None
        self.pointer = InputController(self.app)
        for p in (patch.object(dungeon_nav, "refresh", _refresh),
                  patch.object(RoomsPainter, "paint", lambda painter, scene: bool(_look(painter, scene._camera))),
                  patch.object(inside_roster.Hall, "_rooms", lambda _self: ([], [])),
                  patch("cli_avatars.app.nameplates.seat_inside", lambda *a: None),
                  patch("cli_avatars.app.places.canvas_photos", lambda _app: None),
                  patch.object(inside_roster.Hall, "paint_marks", lambda *a: None),
                  patch.object(inside_roster.Hall, "paint_user", lambda *a: None)):
            p.start()
            self.addCleanup(p.stop)
        self.now = 100.0
        self.tick()
        self.hall = inside_roster.hall(self.book)
        self.keeper = you_view.view_for(self.book)

    def tick(self, n: int = 1) -> None:
        for _ in range(n):
            self.now += TICK
            self.clock.t = self.now
            self.book._now = self.now
            self.book.draw_inside()
            _refresh(self.app.dungeon)

    def pan(self):
        return self.scene._camera.pan

    def far_room(self):
        here = self.keeper.room
        plan = self.hall.plan()
        return max((f for f in plan.floors if not f.corridor and f.name != here),
                   key=lambda f: abs(f.centre()[0] - plan.floor(here).centre()[0])
                   + abs(f.centre()[1] - plan.floor(here).centre()[1]))

    def follow_a_walk(self) -> None:
        """Click a far room: the keeper walks from the king's room and the camera follows it."""
        x, y = self.scene._rooms_painter.to_canvas(*self.far_room().centre())
        self.assertTrue(you_view.click(self.app, SimpleNamespace(x=x, y=y)))
        before = self.pan()
        self.tick(2)
        self.assertIn(USER_ID, self.hall._trips)
        self.assertNotEqual(self.pan(), before, "the camera follows the walk the user asked for")

    def stays(self, what: str) -> None:
        here, scale = self.pan(), self.scene._camera.scale()
        self.tick(6)
        self.assertIn(USER_ID, self.hall._trips, "the keeper is still walking")
        self.assertEqual((self.pan(), self.scene._camera.scale()), (here, scale), f"{what}: the camera stays put")

    def test_the_keeper_starts_in_the_kings_room(self):
        self.assertEqual(self.keeper.room, self.hall.room_of(USER_ID))

    def test_a_drag_ends_the_follow_and_the_camera_stays_where_he_dragged(self):
        self.follow_a_walk()
        self.pointer.on_scene_press(SimpleNamespace(x=5, y=5, x_root=5, y_root=5))
        for k in range(1, 6):
            self.pointer.on_scene_drag(SimpleNamespace(x=5 + 12 * k, y=5 + 6 * k, x_root=0, y_root=0))
        self.pointer.on_scene_release(SimpleNamespace(x=65, y=35, x_root=0, y_root=0))
        self.stays("drag")

    def test_a_wheel_zoom_at_a_point_ends_the_follow(self):
        self.follow_a_walk()
        dungeon_nav.on_wheel(self.app.dungeon, SimpleNamespace(delta=120, num=0, x=300, y=200))
        self.stays("wheel zoom")

    def test_the_minus_key_ends_the_follow(self):
        self.follow_a_walk()
        dungeon_nav.on_key(self.app.dungeon, SimpleNamespace(keysym="minus"))
        self.stays("minus")

    def test_the_plus_key_ends_the_follow(self):
        self.follow_a_walk()
        dungeon_nav.on_key(self.app.dungeon, SimpleNamespace(keysym="plus"))
        self.stays("plus")

    def test_a_walk_nobody_asked_for_does_not_move_the_camera(self):
        here = self.pan()
        self.assertTrue(self.hall.move(USER_ID, self.far_room().name, self.now, keep=False))
        self.tick(4)
        self.assertIn(USER_ID, self.hall._trips)
        self.assertEqual(self.pan(), here)

    def test_a_status_change_of_the_king_does_not_recentre(self):
        self.scene._camera.move(-80, 40)
        here = self.pan()
        for status in ("working", "waiting", "idle"):
            self.app._inside["orch"].agent.status = status
            self.tick(3)
        self.assertEqual(self.pan(), here)


if __name__ == "__main__":
    unittest.main()
