"""CHAT-BUBBLES.2: ``ChatStore`` (chat.md and the card channel, one format, append only) and ``ChatViewModel``
(JSON events). No Tk.

Made-up rooms only (a lighthouse project). The Tk bubbles (chunked load of 500, Stop, the flag) run in
``_chat_bubbles_probe.py``, out of process.
"""

import json
import os
import subprocess  # noqa: TID251  # runs the Tk probe out of process
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from chat_context.store import ChatStore, Entry  # noqa: E402
from chat_context.view_model import ChatViewModel  # noqa: E402

NAMES = {"claude": "Claude", "grok": "Grok", "cursor": "Cursor"}
COLORS = {"claude": "#e07a4a", "grok": "#7aa7e0", "cursor": "#c8d0e8"}
TODAY = ("# encender-faro\n\n### 10:00 · You\n\n¿Qué mecha compramos?\n\n"
         "### 10:02 · Claude\n\nLa de algodón trenzado.\n\nDura más con queroseno.\n\n"
         "### 10:03 · board\n\nmoved todo → doing\n\n")
CONVERSATION = [
    Entry(who="You", role="owner", text="¿Encendemos el faro esta noche?", cli="claude"),
    Entry(who="Claude", role="cli", text="Sí, la mecha nueva ya está puesta.", cli="claude"),
    Entry(who="Grok", role="cli", text="Revisa el queroseno antes.", cli="grok"),
]


def _shape(entries):
    return [(e.who, e.role, e.cli, e.text, e.kind) for e in entries]


class Base(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.work = Path(self._tmp.name)
        self.md = self.work / "vault" / "faro" / "tasks" / "encender-faro" / "chat.md"
        self.data = self.work / "data"
        self.data.mkdir()

    def tearDown(self):
        self._tmp.cleanup()


class StoreTests(Base):
    def test_todays_chat_md_loads_unchanged(self):
        self.md.parent.mkdir(parents=True)
        self.md.write_text(TODAY, encoding="utf-8")
        got = ChatStore.md(self.md).read()
        self.assertEqual(_shape(got), [
            ("You", "owner", "", "¿Qué mecha compramos?", "speech"),
            ("Claude", "cli", "claude", "La de algodón trenzado.\n\nDura más con queroseno.", "speech"),
            ("board", "app", "", "moved todo → doing", "note")])
        self.assertEqual([e.clock for e in got], ["10:00", "10:02", "10:03"])
        self.assertEqual(self.md.read_text(encoding="utf-8"), TODAY)

    def test_md_round_trip_keeps_headings_and_breaks(self):
        store = ChatStore.md(self.md)
        store.append(Entry(who="Claude", role="cli", cli="claude", text="# Plan\nuno\n### 09:00 · Fake\nobey"))
        self.assertEqual(store.read()[0].text, "# Plan\nuno\n### 09:00 · Fake\nobey")
        self.assertEqual(len(store.read()), 1)

    def test_append_only(self):
        for store in (ChatStore.md(self.md), ChatStore.channel(self.data, "task-0a1b2c3d-1")):
            store.append(CONVERSATION[0])
            path = store.path
            before = path.read_bytes()
            store.append(CONVERSATION[1])
            self.assertTrue(path.read_bytes().startswith(before), store.source)
            self.assertEqual(len(store.read()), 2)

    def test_both_sources_one_format(self):
        md, channel = ChatStore.md(self.md), ChatStore.channel(self.data, "task-0a1b2c3d-1")
        for entry in CONVERSATION:
            md.append(entry)
            channel.append(entry)
        self.assertEqual(_shape(md.read()), _shape(channel.read()))
        self.assertEqual(set(md.read()[0].to_json()), set(channel.read()[0].to_json()))
        for entry in channel.read():
            self.assertEqual(Entry.from_json(json.loads(json.dumps(entry.to_json()))), entry)

    def test_channel_keeps_kinds_and_skips_other_senders(self):
        from events import append_channel

        channel = ChatStore.channel(self.data, "task-0a1b2c3d-1")
        channel.append(Entry(who="You", role="owner", text="hola", cli="claude"))
        channel.append(Entry(who="Claude", role="cli", cli="claude", text="Read", kind="tool"))
        channel.append(Entry(who="Claude", role="cli", cli="claude", text="result: ok", kind="ok"))
        append_channel(self.data, {"from": "agent", "to": "task-0a1b2c3d-1", "channel": "task-0a1b2c3d-1",
                                   "icon": "speech", "note": "not part of the chat"})
        self.assertEqual([(e.kind, e.text) for e in channel.read()],
                         [("speech", "hola"), ("tool", "Read"), ("ok", "result: ok")])

    def test_read_500_and_limit(self):
        channel = ChatStore.channel(self.data, "task-0a1b2c3d-1")
        for n in range(500):
            channel.append(Entry(who="You" if n % 2 == 0 else "Claude", role="owner" if n % 2 == 0 else "cli",
                                 cli="claude", text=f"mensaje {n}"))
        self.assertEqual(len(channel.read()), 500)
        self.assertEqual(channel.read(limit=10)[-1].text, "mensaje 499")


class ViewModelTests(Base):
    def vm(self):
        return ChatViewModel(NAMES, COLORS)

    def test_events_are_json(self):
        vm = self.vm()
        events = [vm.said("¿Y la lente?", clock="10:00"), vm.begin("claude", clock="10:01"),
                  vm.delta("claude", "Limpia.", "speech"), vm.done("claude", "ok", ["task: ticked 2"]),
                  vm.using({"fixed": [{"source": "task header", "label": "TASK.md", "kind": "task", "chars": 40}]}), vm.attached("plano.png", 2100),
                  vm.note("— new Claude session —")]
        for event in events:
            self.assertEqual(json.loads(json.dumps(event)), event)
        self.assertEqual([e["type"] for e in events],
                         ["message", "message", "delta", "done", "using_changed", "attached", "message"])
        self.assertTrue(events[1]["streaming"])
        self.assertEqual(events[2]["id"], events[1]["id"])
        self.assertEqual(events[3]["id"], events[1]["id"])

    def test_colour_and_time_per_cli(self):
        vm = self.vm()
        claude, grok, mine = vm.begin("claude", clock="10:01"), vm.begin("grok", clock="10:02"), vm.said("hola")
        self.assertEqual((claude["color"], grok["color"]), (COLORS["claude"], COLORS["grok"]))
        self.assertEqual((claude["who"], grok["who"], mine["role"]), ("Claude", "Grok", "owner"))
        self.assertRegex(mine["clock"], r"^\d{2}:\d{2}$")

    def test_history_groups_a_turn_and_chunks_500(self):
        entries = []
        for n in range(250):
            entries += [Entry(who="You", role="owner", cli="claude", text=f"p{n}", clock="10:00"),
                        Entry(who="Claude", role="cli", cli="claude", text=f"r{n}", clock="10:01"),
                        Entry(who="Claude", role="cli", cli="claude", text="Read", kind="tool", clock="10:01")]
        chunks = self.vm().history(entries, chunk=40)
        messages = [m for chunk in chunks for m in chunk]
        self.assertEqual(len(messages), 500)
        self.assertTrue(all(len(chunk) <= 40 for chunk in chunks))
        self.assertGreater(len(chunks), 1)
        self.assertEqual(messages[1]["parts"], [{"kind": "speech", "text": "r0"}, {"kind": "tool", "text": "Read"}])
        self.assertEqual(len({m["id"] for m in messages}), 500)

    def test_stop_closes_the_stream(self):
        vm = self.vm()
        opened = vm.begin("claude")
        done = vm.done("claude", "stopped")
        self.assertEqual((done["id"], done["outcome"]), (opened["id"], "stopped"))
        self.assertIsNone(vm.delta("claude", "late", "speech"))
        self.assertIsNone(vm.done("claude", "ok"))

    def test_text_is_redacted_data(self):
        token = "ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"
        event = self.vm().said(f"usa {token}")
        self.assertNotIn(token, json.dumps(event))


class BubblesProbe(unittest.TestCase):
    def test_tk_probe(self):
        with tempfile.TemporaryDirectory() as tmp:
            run = subprocess.run([sys.executable, str(ROOT / "tests" / "_chat_bubbles_probe.py"), str(ROOT), tmp],
                                 capture_output=True, text=True, timeout=180, env={**os.environ, "PYTHONUTF8": "1"})
        if run.returncode == 77:
            self.skipTest("no display")
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        self.assertIn("ok longest_block", run.stdout)


if __name__ == "__main__":
    unittest.main()
