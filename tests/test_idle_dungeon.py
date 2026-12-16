"""IDLE-DUNGEON: the Dungeon at rest. Pure parts here, no tkinter in-process; the open app at rest runs in a child
process (``_idle_dungeon_probe.py``)."""

from __future__ import annotations

import json
import os
import subprocess  # noqa: TID251  # the open app runs in a child, like test_you_on_map
import sys
import tempfile
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import sessions  # noqa: E402
from cli_avatars.app import night, rest  # noqa: E402
from cli_avatars.app.room_floor import Floor  # noqa: E402
from cli_avatars.app.tick import TickLoop  # noqa: E402
from cli_avatars.model.agent import AgentInfo  # noqa: E402
from cli_avatars.world.scanner import REST_WALK_S, SessionScanner  # noqa: E402


def agent(aid: str, status: str, source: str = "claude", demo: bool = False) -> AgentInfo:
    return AgentInfo(agent_id=aid, name=aid, status=status, source=source, is_demo=demo)


def room(name: str, origin, size, **extra) -> dict:
    return {"name": name, "origin": list(origin), "size": list(size), "floor": 0, **extra}


LAYOUT = {"rooms": [
    room("Atelier", (0, 0), (12, 9), atelier=True, kind="main"),
    room("~forge-0", (5, 9), (3, 3), corridor=True),
    room("Forja", (1, 12), (10, 8), kind="forge"),
    room("~project-0", (12, 3), (10, 3), corridor=True),
    room("lantern", (22, -2), (18, 12), kind="project"),
    room("~task-0", (36, 10), (3, 3), corridor=True),
    room("Trim the wick", (33, 13), (8, 6), kind="task"),
]}


class Working(unittest.TestCase):
    def test_only_a_cli_session_at_work_wakes_the_map(self):
        self.assertTrue(rest.cli_working({"a": agent("a", "busy")}))
        self.assertTrue(rest.cli_working([agent("g", "thinking", "grok")]))
        self.assertTrue(rest.cli_working([agent("s", "subagent")]))
        self.assertFalse(rest.cli_working([agent("a", "idle"), agent("b", "blocked")]))
        self.assertFalse(rest.cli_working([agent("bot:x", "busy", "bot")]))
        self.assertFalse(rest.cli_working([agent("demo", "busy", "", demo=True)]))
        self.assertFalse(rest.cli_working({}))


class Lit(unittest.TestCase):
    def test_the_main_rooms_and_the_corridor_between_them_stay_lit(self):
        self.assertEqual(rest.lit_rooms(LAYOUT, ()), {"Atelier", "~forge-0", "Forja"})

    def test_a_working_bots_room_and_a_corridor_to_a_lit_room_light_up(self):
        lit = rest.lit_rooms(LAYOUT, {"lantern"})
        self.assertEqual(lit, {"Atelier", "~forge-0", "Forja", "lantern", "~project-0"})
        self.assertNotIn("~task-0", lit)

    def test_the_apothecary_and_the_park_are_main_rooms(self):
        self.assertTrue(rest.main_room({"name": "Apothecary"}))
        self.assertTrue(rest.main_room({"name": "lawn", "kind": "park"}))
        self.assertFalse(rest.main_room({"name": "s1", "kind": "simple"}))
        self.assertEqual(rest.lit_rooms(None, ()), frozenset())


class Fades(unittest.TestCase):
    def test_dusk_dawn_and_a_turn_back_halfway(self):
        r, lit = rest.Rest(), frozenset({"Atelier"})
        r.update(True, lit, 100.0)
        self.assertFalse(r.resting())
        r.update(False, lit, 100.0)
        self.assertTrue(r.resting())
        self.assertEqual((r.was, r.lit), (None, lit))
        self.assertAlmostEqual(r.progress(100.0 + rest.FADE_S["dusk"] / 2), 0.5)
        r.update(True, lit, 100.0 + rest.FADE_S["dusk"] / 2)
        self.assertEqual((r.was, r.lit), (lit, None))
        self.assertAlmostEqual(r.progress(100.0 + rest.FADE_S["dusk"] / 2), 0.5)
        self.assertEqual(r.progress(102.0), 1.0)

    def test_a_new_lit_room_fades_in_over_a_shift(self):
        r = rest.Rest()
        r.update(False, frozenset({"Atelier"}), 0.0)
        r.update(False, frozenset({"Atelier", "lantern"}), 10.0)
        self.assertEqual(r.was, {"Atelier"})
        self.assertAlmostEqual(r.progress(10.0 + rest.FADE_S["shift"]), 1.0)

    def test_the_tick_slows_only_at_rest_with_nothing_moving(self):
        r, full = rest.Rest(), rest.full_ms()
        self.assertEqual(r.interval_ms(0.0, False), full)
        r.update(False, frozenset(), 0.0)
        self.assertEqual(r.interval_ms(1.0, False), full, "fading")
        self.assertEqual(r.interval_ms(10.0, False), rest.REST_MS)
        self.assertEqual(r.interval_ms(10.0, True), rest.HIDDEN_MS)
        self.assertEqual(r.interval_ms(10.0, False, busy=True), full)
        r.poke(10.0)
        self.assertEqual(r.interval_ms(12.0, False), full)
        self.assertEqual(r.interval_ms(10.0 + rest.AWAKE_S + 0.1, False), rest.REST_MS)

    def test_the_next_tick_waits_what_rest_says(self):
        calls = []
        app = SimpleNamespace(_rest=SimpleNamespace(next_ms=rest.REST_MS), _tick=None,
                              root=SimpleNamespace(after=lambda ms, fn: calls.append(ms)))
        TickLoop(app).schedule()
        app._rest = None
        TickLoop(app).schedule()
        self.assertEqual(calls, [rest.REST_MS, rest.full_ms()])


class Night(unittest.TestCase):
    def test_a_room_darkens_in_steps_and_a_lit_one_never(self):
        lit = frozenset({"Atelier"})
        self.assertEqual([night.step(None, lit, "lantern", t) for t in (0, 0.3, 0.6, 1)], [0, 1, 2, night.FULL])
        self.assertEqual({night.step(None, lit, "Atelier", t) for t in (0, 0.5, 1)}, {0})
        self.assertEqual(night.step(lit, None, "lantern", 1.0), 0)
        self.assertEqual(night.glow(None, lit, "Atelier", 0.5), 0.5)
        self.assertEqual(night.glow(lit, frozenset({"lantern"}), "Atelier", 1.0), 0.0)

    def test_the_hull_takes_the_back_walls_and_a_corridor_keeps_low(self):
        hall = night.hull(Floor("a", 0, 0, 2, 2, False), 0, 0)
        self.assertEqual(hall[0], (-32, 16))
        self.assertEqual(hall[2], (0, -night.WALL_PX[0]))
        self.assertEqual(hall[5], (0, 32))
        low = night.hull(Floor("c", 0, 0, 2, 2, True), 0, 0)
        self.assertEqual(low[2], (0, -night.WALL_PX[1]))
        grown = night.hull(Floor("a", 0, 0, 2, 2, False), 0, 0, 5)
        self.assertEqual((grown[0], grown[5]), ((-37, 16), (0, 37)))


class _Source:
    name = "claude"

    def __init__(self, ids):
        self.ids = ids

    def scan(self):
        return [sessions.SessionInfo(agent_id=i, name=i, status="idle", source="claude") for i in self.ids]


class Scanner(unittest.TestCase):
    def scanner(self, ids):
        scan = SessionScanner(sources=[_Source(ids)], listen=False)
        walks = []

        def walk(found):
            walks.append(sorted(found))
            for ai in found.values():
                ai.pid = 4242

        scan._match_pids = walk
        return scan, walks

    def test_awake_every_scan_walks_the_processes(self):
        scan, walks = self.scanner(["a1"])
        scan._scan()
        scan._scan()
        self.assertEqual(len(walks), 2)

    def test_at_rest_the_walk_waits_for_a_new_session_and_the_pids_stand(self):
        scan, walks = self.scanner(["a1"])
        scan.resting = True
        scan._scan()
        scan._scan()
        self.assertEqual(len(walks), 1)
        self.assertEqual(scan.get_agents()["a1"].pid, 4242)
        scan._source.inner.sources[0].ids = ["a1", "b2"]
        scan._scan()
        self.assertEqual(walks[-1], ["a1", "b2"])
        with patch("cli_avatars.world.scanner.time.monotonic", return_value=time.monotonic() + REST_WALK_S + 1):
            scan._scan()
        self.assertEqual(len(walks), 3)


class Transcripts(unittest.TestCase):
    def test_an_unchanged_transcript_is_not_read_again(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / "-w-lantern"
            folder.mkdir()
            path = folder / "0f0e0d0c-0000-4000-8000-000000000001.jsonl"
            path.write_text(json.dumps({"type": "result", "subtype": "success"}) + "\n", encoding="utf-8")
            source = sessions.ClaudeJsonlSource(Path(tmp))
            real, reads = source._parse_tail, []
            source._parse_tail = lambda p: reads.append(p) or real(p)
            first = source.scan()
            again = source.scan()
            self.assertEqual(len(reads), 1)
            self.assertEqual([(s.agent_id, s.status) for s in again], [(s.agent_id, s.status) for s in first])
            stat = path.stat()
            with open(path, "a", encoding="utf-8") as handle:
                handle.write(json.dumps({"type": "assistant", "message": {"content": [
                    {"type": "tool_use", "name": "Edit", "input": {}}]}}) + "\n")
            os.utime(path, ns=(stat.st_atime_ns, stat.st_mtime_ns + 1_000_000))
            busy = source.scan()
            self.assertEqual(len(reads), 2)
            self.assertEqual(busy[0].status, sessions.BUSY)


class OpenApp(unittest.TestCase):
    def test_the_open_app_goes_dark_at_rest_keeps_its_main_rooms_lit_and_wakes(self):
        with tempfile.TemporaryDirectory() as tmp:
            env = dict(os.environ, CLI_AVATARS_DATA_DIR=str(Path(tmp) / "appdata"), HOME=str(Path(tmp) / "home"))
            result = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_idle_dungeon_probe.py"), str(ROOT), str(Path(tmp) / "w")],
                capture_output=True, text=True, timeout=170, env=env,
            )
        if result.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr[-3000:])
        self.assertTrue(result.stdout.rstrip().endswith("done"), result.stdout)


if __name__ == "__main__":
    unittest.main()
