"""BOTDOING: a 2-line nameplate (name, then the current task or "idle · <age>") and the HUD's "working N · idle M"."""

from __future__ import annotations

import json
import subprocess  # noqa: TID251  # the Tk floor runs in a child, like test_noflicker
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from bots.service import BotService  # noqa: E402
from bots.status_source import SourceConfig  # noqa: E402
from cli_avatars.app import nameplates, status_ink  # noqa: E402
from cli_avatars.model import doing  # noqa: E402
from cli_avatars.model.agent import AgentInfo  # noqa: E402
from cli_avatars.world.avatar import Avatar  # noqa: E402

NOW = 1_800_000_000.0
WRITES = ("create_text", "itemconfigure", "coords_set", "delete", "tag_raise")


def _bot(name, status="idle", task="", line="", ago=0.0, **kw):
    info = AgentInfo(f"bot:{name.lower()}", name, status=status, source="bot", last_seen=NOW - ago, **kw)
    info.task_title, info.status_line = task, line
    return info


def _plate(info) -> list[str]:
    with patch.object(doing, "_now", lambda: NOW):
        return Avatar(info, 800, 600, 0, None).plate_text().split("\n")


class PlateLines(unittest.TestCase):
    def test_a_working_bot_shows_its_name_then_its_task(self):
        self.assertEqual(_plate(_bot("Wren", "busy", task="Inbox triage", line="drafting a note")),
                         ["Wren", "Inbox triage"])
        self.assertEqual(_plate(_bot("Wren", "thinking", line="reading the board")), ["Wren", "reading the board"])

    def test_a_long_task_ends_in_an_ellipsis_at_the_plate_width(self):
        title = "Sort the whole made-up inbox by sender"
        second = _plate(_bot("Wren", "busy", task=title))[1]
        self.assertEqual(len(second), doing.WIDTH)
        self.assertTrue(second.endswith("…"))
        self.assertTrue(title.startswith(second[:-1]))

    def test_a_working_session_without_task_text_shows_its_state_and_tool(self):
        info = AgentInfo("5a1b2c3d", "Orrin", status="busy", tool="Read", subagents=2, last_seen=NOW)
        self.assertEqual(_plate(info), ["Orrin", "busy →Read ⚡2"])

    def test_an_idle_bot_shows_idle_and_how_long(self):
        for ago, want in ((20, "idle"), (45 * 60, "idle · 45m"), (3600 + 50, "idle · 1h"), (3 * 3600 + 1800, "idle · 3h"),
                          (2 * 86400 + 7200, "idle · 2d")):
            self.assertEqual(_plate(_bot("Wren", "idle", task="old task", ago=ago)), ["Wren", want], ago)

    def test_needs_you_and_error_keep_their_word(self):
        self.assertEqual(_plate(_bot("Wren", "blocked", ago=7200))[1], "needs you")
        self.assertEqual(_plate(_bot("Wren", "error", ago=7200))[1], "error")

    def test_the_plate_is_two_lines(self):
        for info in (_bot("Wren", "busy", task="Inbox triage", line="x"), _bot("Wren", ago=5000),
                     AgentInfo("a", "Orrin", status="subagent", tool="Bash", subagents=3, last_seen=NOW)):
            self.assertEqual(len(_plate(info)), 2)


class HudCount(unittest.TestCase):
    def test_working_and_idle_counts(self):
        agents = {
            "a": _bot("A", "busy"), "b": _bot("B", "thinking"), "c": _bot("C", "subagent"),
            "d": _bot("D", "idle"), "e": _bot("E", "blocked"), "f": _bot("F", "error"),
            "demo": AgentInfo("demo", "Caine", status="busy", is_demo=True),
            "kid": AgentInfo("kid", "kid", status="busy", parent_id="a"),
        }
        self.assertEqual(doing.counts(agents), (3, 3))
        self.assertEqual(doing.counts(agents, asleep=2), (3, 5), "sleeping bots count as idle")
        self.assertEqual(doing.caption(*doing.counts(agents)), "working 3 · idle 3")
        self.assertEqual(doing.caption(0, 0), "working 0 · idle 0")


class _Canvas:
    """Records writes; item 1 is the nameplate label."""

    def __init__(self) -> None:
        self.calls: list[str] = []
        self.items: dict[int, dict] = {1: {"text": "", "fill": "white", "at": (200.0, 100.0)}}
        self._next = 1

    def coords(self, item, *xy):
        if xy:
            self.calls.append("coords_set")
            self.items[item]["at"] = tuple(xy)
            return None
        return list(self.items[item]["at"]) if item in self.items else []

    def bbox(self, item):
        x, y = self.items[item]["at"]
        lines = self.items[item]["text"].count("\n") + 1
        return (int(x) - 40, int(y) - 6 * lines, int(x) + 40, int(y) + 6 * lines)

    def type(self, item):
        return "text" if item in self.items else None

    def create_text(self, x, y, **kw):
        self.calls.append("create_text")
        self._next += 1
        self.items[self._next] = {"text": kw.get("text", ""), "fill": kw.get("fill"), "at": (x, y)}
        return self._next

    def itemconfigure(self, item, **kw):
        self.calls.append("itemconfigure")
        self.items[item].update(kw)

    def itemcget(self, item, key):
        return self.items[item][key]

    def delete(self, item):
        self.calls.append("delete")
        self.items.pop(item, None)

    def tag_raise(self, *_a):
        self.calls.append("tag_raise")

    def after(self, _ms, _fn):
        return "t"

    def after_cancel(self, _key):
        pass


def _frame(canvas, marks, av, now) -> None:
    """A Dungeon frame: the core writes the full plate only when it changed, then the colour sweep."""
    with patch.object(doing, "_now", lambda: now):
        label = canvas.items[1]
        if label.get("core") != av.plate_text():
            canvas.calls.append("core")
            label["core"] = label["text"] = av.plate_text()
        av.lbl_id, av._spr_canvas = 1, canvas
        canvas._status_marks = marks
        status_ink.sweep(SimpleNamespace(app=SimpleNamespace(dungeon=SimpleNamespace(scene=canvas),
                                                             _inside={av.agent.agent_id: av})))


class PlateWrites(unittest.TestCase):
    def test_the_coloured_second_line_is_the_task_in_the_state_colour(self):
        canvas, av = _Canvas(), Avatar(_bot("Wren", "busy", task="Inbox triage"), 800, 600, 0, None)
        marks = status_ink.Marks(canvas)
        _frame(canvas, marks, av, NOW)
        item = canvas.items[marks.item(av.agent.agent_id)]
        self.assertEqual((item["text"], item["fill"]), ("Inbox triage", status_ink.colour("busy")))
        self.assertEqual(canvas.items[1]["text"].split("\n")[1].strip(), "", "the white line stays under")

    def test_idle_frames_write_nothing_and_the_age_ticks_once_a_minute(self):
        canvas, av = _Canvas(), Avatar(_bot("Wren", "idle", ago=3 * 60 + 5), 800, 600, 0, None)
        marks = status_ink.Marks(canvas)
        _frame(canvas, marks, av, NOW)
        self.assertEqual(canvas.items[marks.item(av.agent.agent_id)]["text"], "idle · 3m")
        canvas.calls.clear()
        for step in range(50):  # 50 frames inside the same minute
            _frame(canvas, marks, av, NOW + step * 0.5)
        self.assertEqual([c for c in canvas.calls if c in (*WRITES, "core")], [], "no write while the text stays")
        _frame(canvas, marks, av, NOW + 60)
        self.assertEqual(canvas.items[marks.item(av.agent.agent_id)]["text"], "idle · 4m")
        self.assertEqual(canvas.calls.count("core"), 1, "the plate is rewritten once on the minute")
        self.assertEqual([c for c in canvas.calls if c in WRITES], ["itemconfigure", "itemconfigure"],
                         "blank line once, coloured line once")


class _Scene:
    def winfo_width(self):
        return 360

    def winfo_height(self):
        return 240


def _size(_scene, text):
    lines = text.split("\n")
    return 6 * max(len(line) for line in lines) + 6, 11 * len(lines) + 2


def _clear(a, b) -> bool:
    return a[2] < b[0] or b[2] < a[0] or a[3] < b[1] or b[3] < a[1]


class TwoLinePlateSeats(unittest.TestCase):
    def test_four_two_line_plates_in_a_small_room_keep_apart_and_off_the_hud(self):
        infos = [_bot("Wren", "busy", task="Inbox triage"), _bot("Quill", "thinking", task="Sort the made-up board"),
                 _bot("Mira", ago=3700), _bot("Tess", ago=200)]
        avs = {i.agent_id: Avatar(i, 800, 600, 0, None) for i in infos}
        for av in avs.values():
            av.aw = av.ah = 48
        spots = dict(zip(avs, ((150.0, 140.0), (190.0, 142.0), (170.0, 170.0), (210.0, 168.0)), strict=True))
        hud = [(120, 40, 260, 70)]
        with patch.object(nameplates, "plate_pixels", _size), patch.object(doing, "_now", lambda: NOW):
            for _ in range(3):
                nameplates.seat_inside(_Scene(), sorted(avs), spots, avs, None, hud)
                boxes = {}
                for aid, av in avs.items():
                    left, top, width, height = av._label_box
                    self.assertEqual(av.plate_text().count("\n"), 1)
                    boxes[aid] = (left, top, left + width, top + height)
                names = sorted(boxes)
                for n, a in enumerate(names):
                    self.assertTrue(_clear(boxes[a], hud[0]), f"{a} {boxes[a]} touches the HUD")
                    self.assertTrue(0 <= boxes[a][0] and boxes[a][2] <= 360 and 0 <= boxes[a][1], boxes[a])
                    for b in names[n + 1:]:
                        self.assertTrue(_clear(boxes[a], boxes[b]), f"{a} {boxes[a]} touches {b} {boxes[b]}")


class BotTaskSource(unittest.TestCase):
    def test_dungeon_bots_carry_their_task_title(self):
        with tempfile.TemporaryDirectory() as tmp:
            service = BotService(Path(tmp), runner=lambda *_a: (_ for _ in ()).throw(OSError("network down")))
            service.import_example()
            group = next(item for item, _bots in service.sections() if item.name == "OCA")
            service.set_show(group.id, True)
            bot_id = next(bot.id for bot, _s in service.sections()[0][1] if bot.name == "Release Oca")
            folder = Path(tmp) / "bots" / "status-local" / "status"
            folder.mkdir(parents=True)
            (folder / f"{bot_id}.json").write_text(json.dumps({
                "schema_version": 1, "bot": bot_id, "state": "busy", "line": "drafting a note",
                "task_title": "Inbox triage", "updated_at": "2026-11-23T18:00:00Z"}), encoding="utf-8")
            service.save_source(SourceConfig(kind="folder", folder="status-local"))
            service.poll(datetime(2026, 11, 23, 18, 1, tzinfo=timezone.utc).timestamp())
            shown = service.dungeon_agents()[f"bot:{bot_id}"]
            self.assertEqual(shown.task_title, "Inbox triage")
            self.assertEqual(Avatar(shown, 800, 600, 0, None).plate_text(), "Release Oca\nInbox triage")


class RealFloor(unittest.TestCase):
    def test_real_dungeon_plates_hud_and_idle_writes(self):
        with tempfile.TemporaryDirectory() as data:
            proc = subprocess.run(
                [sys.executable, str(ROOT / "tests" / "_bot_doing_probe.py"), str(ROOT), data],
                cwd=ROOT, capture_output=True, text=True, timeout=240, shell=False,
            )
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout[-3000:] + proc.stderr[-3000:])
        for name in ("working plate is name then task", "idle plate is idle and its age", "hud counts working and idle",
                     "plates keep apart and off the titles", "no no-op write over 50 idle frames",
                     "the hud label is written only on change", "the age ticks the plate once"):
            self.assertIn(f"ok {name}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
