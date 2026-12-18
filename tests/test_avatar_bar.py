"""AVATAR-BAR: the floating bubble of active avatars inside the Dungeon; side setting, active list, geometry, target."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from cli_avatars.app import avatar_bar as bar  # noqa: E402

SIZE = (800, 600)


def agent(aid, status="idle", source="claude", task="", clone=False, name=None):
    return SimpleNamespace(agent_id=aid, name=name or aid, status=status, source=source, task_title=task,
                           clone=clone, skin="caine", failed=False)


class SideSetting(unittest.TestCase):
    def test_default_is_right(self):
        self.assertEqual(bar.side_of({}), "right")
        self.assertEqual(bar.side_of({"ui": {"avatar_bar": "diagonal"}}), "right")
        self.assertEqual(bar.side_of(None), "right")

    def test_each_side_round_trips_and_keeps_other_keys(self):
        for side in ("left", "right", "top", "bottom"):
            config = bar.with_side({"ui": {"mvp": True}, "sound": {"cues": False}}, side)
            self.assertEqual(bar.side_of(config), side)
            self.assertTrue(config["ui"]["mvp"])
            self.assertEqual(config["sound"], {"cues": False})

    def test_bad_side_saves_default(self):
        self.assertEqual(bar.with_side({}, "up")["ui"]["avatar_bar"], "right")


class ActiveList(unittest.TestCase):
    def test_live_sessions_working_bots_linked_cast_and_clones(self):
        agents = {
            "s-1": agent("s-1", "idle", "claude", name="Sesión"),
            "bot-idle": agent("bot-idle", "idle", "bot"),
            "bot-busy": agent("bot-busy", "busy", "bot"),
            "cast:claude": agent("cast:claude", "idle", "bot", task="Atelier"),
            "cast:claude:2": agent("cast:claude:2", "idle", "bot", task="Forja", clone=True),
            "cast:cursor": agent("cast:cursor", "idle", "bot"),
            "bot-stuck": agent("bot-stuck", "blocked", "bot"),
        }
        ids = [f.aid for f in bar.active(agents)]
        self.assertEqual(set(ids), {"s-1", "bot-busy", "cast:claude", "cast:claude:2", "bot-stuck"})
        self.assertEqual(ids[0], "bot-stuck")
        self.assertTrue(next(f for f in bar.active(agents) if f.aid == "cast:claude:2").clone)

    def test_user_avatar_is_never_listed(self):
        self.assertEqual(bar.active({bar.USER_ID: agent(bar.USER_ID, "busy", "claude")}), [])


class Geometry(unittest.TestCase):
    def test_collapsed_pill_sits_on_its_side(self):
        right = bar.shape("right", SIZE, 3, 0.0)
        self.assertGreater(right.plate[2], SIZE[0] - 20)
        self.assertAlmostEqual((right.plate[1] + right.plate[3]) / 2, SIZE[1] / 2, delta=2)
        left = bar.shape("left", SIZE, 3, 0.0)
        self.assertLess(left.plate[0], 20)
        top = bar.shape("top", SIZE, 3, 0.0)
        self.assertLess(top.plate[1], 20)
        bottom = bar.shape("bottom", SIZE, 3, 0.0)
        self.assertGreater(bottom.plate[3], SIZE[1] - 20)
        self.assertEqual(right.circles, ())

    def test_open_bubble_holds_one_circle_per_avatar_along_its_side(self):
        for side in ("left", "right", "top", "bottom"):
            s = bar.shape(side, SIZE, 4, 1.0)
            self.assertEqual(len(s.circles), 4)
            for x, y in s.circles:
                self.assertTrue(s.plate[0] < x < s.plate[2] and s.plate[1] < y < s.plate[3], side)
            xs, ys = {c[0] for c in s.circles}, {c[1] for c in s.circles}
            self.assertEqual(len(xs if side in ("left", "right") else ys), 1, side)

    def test_too_many_avatars_are_capped_to_the_view(self):
        s = bar.shape("right", (800, 300), 40, 1.0)
        self.assertLess(len(s.circles), 40)
        self.assertGreaterEqual(s.plate[1], 0)
        self.assertLessEqual(s.plate[3], 300)

    def test_hit_finds_the_circle_under_the_pointer(self):
        s = bar.shape("right", SIZE, 3, 1.0)
        self.assertEqual(bar.hit(s, *s.circles[1]), 1)
        self.assertEqual(bar.hit(s, 5, 5), None)
        self.assertTrue(bar.inside(s, *s.circles[0]))

    def test_ease_opens_and_closes_over_time(self):
        k = bar.ease(0.0, True, 0.05)
        self.assertTrue(0.0 < k < 1.0)
        self.assertEqual(bar.ease(k, True, 5.0), 1.0)
        self.assertEqual(bar.ease(1.0, False, 5.0), 0.0)
        self.assertEqual(bar.step(0.5), round(0.5 * bar.STEPS))


class Target(unittest.TestCase):
    def test_room_it_walks_to_then_under_its_feet_then_its_home(self):
        self.assertEqual(bar.target("Pulir la lente", "Forja", "Atelier"), "Pulir la lente")
        self.assertEqual(bar.target(None, "Forja", "Atelier"), "Forja")
        self.assertEqual(bar.target(None, None, "Atelier"), "Atelier")
        self.assertIsNone(bar.target(None, None, None))

    def test_tip_names_its_task_else_its_room(self):
        face = bar.active({"s": agent("s", "blocked", task="Pulir la lente", name="Claude")})[0]
        self.assertEqual(bar.tip_lines(face, "Forja"), ["Claude", "Pulir la lente", "blocked"])
        face = bar.active({"s": agent("s", "busy", name="Claude")})[0]
        self.assertEqual(bar.tip_lines(face, "Forja"), ["Claude", "Forja", "busy"])


class _Scene:
    def __init__(self) -> None:
        self.items, self.next, self.writes, self.later = {}, 1, [], []

    def winfo_width(self):
        return SIZE[0]

    def winfo_height(self):
        return SIZE[1]

    def create_image(self, x, y, **kw):
        self.items[self.next] = [x, y]
        self.next += 1
        return self.next - 1

    def itemconfigure(self, item, **kw):
        self.writes.append(("conf", item, tuple(kw)))

    def coords(self, item, *xy):
        if not xy:
            return list(self.items[item])
        self.writes.append(("coords", item))
        self.items[item] = list(xy)

    def delete(self, item):
        self.items.pop(item, None)

    def find_withtag(self, tag):
        return (tag,) if tag in self.items else tuple(self.items)

    def find_all(self):
        return tuple(self.items)

    def tag_raise(self, *_a):
        self.writes.append(("raise",))

    def after(self, _ms, fn):
        self.later.append(fn)

    def configure(self, **_kw):
        pass


class View(unittest.TestCase):
    def setUp(self):
        from unittest.mock import patch

        from cli_avatars.app import avatar_bar_view as view_mod
        from cli_avatars.model.place import INSIDE

        self.mod = view_mod
        self.built = []
        patcher = patch.object(view_mod, "_photo", side_effect=lambda _s, key: self.built.append(key) or key)
        patcher.start()
        self.addCleanup(patcher.stop)
        cue = patch.object(view_mod, "_cue")
        cue.start()
        self.addCleanup(cue.stop)
        agents = {"s-1": agent("s-1", "busy"), "s-2": agent("s-2", "blocked"), "bot": agent("bot", "idle", "bot")}
        inside = {aid: SimpleNamespace(agent=a) for aid, a in agents.items()}
        actors = {aid: SimpleNamespace(where=INSIDE) for aid in agents}
        self.scene = _Scene()
        self.view = SimpleNamespace(scene=self.scene, _center="dungeon")
        self.app = SimpleNamespace(dungeon=self.view, _inside=inside, config={"ui": {"avatar_bar": "left"}})
        self.view.app = self.app
        self.book = SimpleNamespace(app=self.app, _actors=actors)

    def test_idle_frames_build_nothing_and_write_nothing(self):
        self.mod.paint(self.book)
        built, self.scene.writes = len(self.built), []
        for _ in range(20):
            self.mod.paint(self.book)
        self.assertEqual(len(self.built), built)
        self.assertEqual(self.scene.writes, [])
        b = self.mod.bar_for(self.view)
        self.assertEqual([f.aid for f in b.faces], ["s-2", "s-1"])
        self.assertLess(b.shape.plate[0], 20)

    def test_hover_opens_then_leaving_folds_with_a_few_cached_steps(self):
        from unittest.mock import patch

        self.mod.paint(self.book)
        b = self.mod.bar_for(self.view)
        clock = [100.0]
        with patch.object(self.mod.time, "monotonic", side_effect=lambda: clock[0]):
            b.last = clock[0]
            self.mod.motion(self.view, *self._centre(b))
            self.assertTrue(b.opening)
            for _ in range(30):
                clock[0] += 0.016
                for fn in self.scene.later[:]:
                    self.scene.later.remove(fn)
                    fn()
            self.assertEqual(b.k, 1.0)
            self.assertEqual(len(b.shape.circles), 2)
            self.mod.motion(self.view, 400, 300)
            for _ in range(60):
                clock[0] += 0.016
                for fn in self.scene.later[:]:
                    self.scene.later.remove(fn)
                    fn()
        self.assertEqual(b.k, 0.0)
        plates = {k for k in self.built if k[0] == "plate"}
        self.assertLessEqual(len(plates), 2 * (bar.STEPS + 1))

    def test_click_on_a_portrait_goes_to_that_avatar(self):
        from unittest.mock import patch

        self.mod.paint(self.book)
        b = self.mod.bar_for(self.view)
        b.k, b.opening = 1.0, True
        self.mod.paint(self.book)
        x, y = b.shape.circles[1]
        event = SimpleNamespace(x=x, y=y)
        with patch.object(self.mod, "go") as go:
            self.assertTrue(self.mod.press(self.app, event))
            self.assertTrue(self.mod.release(self.app, event))
        go.assert_called_once_with(self.app, "s-1")
        self.assertFalse(self.mod.press(self.app, SimpleNamespace(x=400, y=300)))

    def _centre(self, b):
        x0, y0, x1, y1 = b.shape.plate
        return (x0 + x1) / 2, (y0 + y1) / 2


if __name__ == "__main__":
    unittest.main()
