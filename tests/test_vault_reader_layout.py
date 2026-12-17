"""The lite reader on Daniel's vault: numbered PARA folders, ``tasks/<task>.md`` notes, flat project notes,
and a nested ``cli-avatars-dungeon/``. Reading never changes the vault. The lite server only returns what was listed."""

import http.client
import json
import os
import shutil
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from dashboard_lite import server  # noqa: E402
from vault import layout, para, room_read  # noqa: E402

DUNGEON = "cli-avatars-dungeon"
WIRE = f"{DUNGEON}/1-Projects/cli/tasks/wire-scene.md"
FLAT = "10 - Projects/Project - CLI Avatars.md"


def _write(root: Path, rel: str, text: str) -> None:
    path = root / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def build(root: Path) -> None:
    """A small RuneIsaRaido-shaped vault: numbered buckets, plus a dungeon of standard folders."""
    _write(root, FLAT, """---
title: CLI Avatars
status: doing
goal: a desktop overlay
next: read the vault
---
# CLI Avatars

Walk the screen.
""")
    _write(root, "10 - Projects/CONTEXT.md", "# context\n")
    _write(root, "10 - Projects/AGENTS.md", "# agents\n")
    _write(root, "10 - Projects/README.md", "# readme\n")
    _write(root, "10 - Projects/_templates/Skip Me.md", "# skip\n")
    _write(root, "10 - Projects/.hidden.md", "# hidden\n")
    _write(root, "10 - Projects/demo/tasks/hold.md", """---
title: Hold the ladder
status: todo
waiting: a dry day
---
# Hold the ladder
""")
    _write(root, "10 - Projects/demo/tasks/hold.chat.md", "not a task\n")
    _write(root, "20 - Areas/Area - Home.md", "# Home\n\nKeep the lamps lit.\n")
    _write(root, "30 - Resources/glossary/TASK.md", "---\ntitle: Rune glossary\nstatus: done\n---\n# Rune glossary\n")
    _write(root, "zz_archive/old-tower/TASK.md", "---\ntitle: Old tower\nstatus: done\n---\n# Old tower\n")
    _write(root, "00 - Home/Today.md", "# today\n")
    _write(root, "1-Projects/lantern/TASK.md", "---\nid: LG\ntitle: Lantern\nstatus: doing\n---\n# Lantern\n\nGlow.\n")
    _write(root, WIRE, """---
title: Wire the scene
status: doing
waiting: the sprite sheet
next: crop the frames
turn: 3
taken_by: ember
needs_input: true
---
# Wire the scene

Hook the lantern to the room.

## Open questions

- [ ] Q: Which row is idle?
""")
    _write(root, f"{DUNGEON}/1-Projects/cli/tasks/wire-scene.chat.md", "# wire-scene\n\n### 09:00 · Ada\n\nhello\n\n")
    _write(root, f"{DUNGEON}/1-Projects/cli/tasks/.secret.md", "# secret\n")
    _write(root, f"{DUNGEON}/1-Projects/cli/tasks/bare.md", "# Sweep the path\n\nBring a broom.\n")
    _write(root, f"{DUNGEON}/1-Projects/cli/tasks/stem-only.md", "just words\n")
    _write(root, f"{DUNGEON}/1-Projects/cli/CONTEXT.md", "---\ngoal: the dungeon project\n---\n# cli\n")


def snapshot(root: Path) -> dict:
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in sorted(root.rglob("*")) if p.is_file()}


PARENT_RELS = [
    "1-Projects/lantern",
    FLAT,
    "10 - Projects/demo/tasks/hold.md",
    "20 - Areas/Area - Home.md",
    "30 - Resources/glossary",
    f"{DUNGEON}/1-Projects/cli/tasks/bare.md",
    f"{DUNGEON}/1-Projects/cli/tasks/stem-only.md",
    WIRE,
    "zz_archive/old-tower",
]


class ParaNames(unittest.TestCase):
    def test_bucket_names(self):
        self.assertEqual(para.canonical_para("1-Projects"), layout.PROJECTS)
        self.assertEqual(para.canonical_para("10 - Projects"), layout.PROJECTS)
        self.assertEqual(para.canonical_para("20 - Areas"), layout.AREAS)
        self.assertEqual(para.canonical_para("30 - Resources"), layout.RESOURCES)
        self.assertEqual(para.canonical_para("40 - Archive"), layout.ARCHIVE)
        self.assertEqual(para.canonical_para("zz_archive"), layout.ARCHIVE)
        self.assertEqual(para.canonical_para("ZZ-Archive"), layout.ARCHIVE)
        self.assertIsNone(para.canonical_para("00 - Home"))
        self.assertIsNone(para.canonical_para("zzarchive"))
        self.assertIsNone(para.canonical_para("my-projects"))


class FlexibleVaultRead(unittest.TestCase):
    def setUp(self):
        self._tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self._tmp, True)
        self.root = self._tmp / "RuneIsaRaido"
        build(self.root)
        outside = self._tmp / "outside.md"
        outside.write_text("---\ntitle: secret\n---\n", encoding="utf-8")
        if os.name != "nt":
            (self.root / "10 - Projects" / "Linked.md").symlink_to(outside)

    def test_numbered_folders_task_notes_and_flat_projects(self):
        before = snapshot(self.root)
        rooms = {room.rel: room for room in room_read.rooms(self.root)}
        self.assertEqual(sorted(rooms), PARENT_RELS)
        self.assertEqual(rooms[FLAT].para, "10 - Projects")
        self.assertEqual((rooms[FLAT].title, rooms[FLAT].status), ("CLI Avatars", "doing"))
        self.assertEqual(rooms["20 - Areas/Area - Home.md"].para, "20 - Areas")
        self.assertEqual(rooms["20 - Areas/Area - Home.md"].title, "Home")
        self.assertEqual(rooms["30 - Resources/glossary"].para, "30 - Resources")
        self.assertEqual(rooms["zz_archive/old-tower"].para, "zz_archive")
        self.assertEqual(rooms["zz_archive/old-tower"].title, "Old tower")
        self.assertEqual(rooms["1-Projects/lantern"].para, "1-Projects")
        wire = rooms[WIRE]
        self.assertEqual(wire.para, "1-Projects")
        self.assertEqual((wire.title, wire.status, wire.waiting, wire.next, wire.turn, wire.taken_by, wire.owner_bot),
                         ("Wire the scene", "doing", "the sprite sheet", "crop the frames", "3", "ember", "ember"))
        self.assertTrue(wire.needs_input and wire.needs_you)
        self.assertEqual(wire.questions, [{"q": "Which row is idle?", "a": "", "done": False}])
        self.assertEqual(rooms[f"{DUNGEON}/1-Projects/cli/tasks/bare.md"].title, "Sweep the path")
        self.assertEqual(rooms[f"{DUNGEON}/1-Projects/cli/tasks/stem-only.md"].title, "stem-only")
        self.assertEqual(snapshot(self.root), before)

    def test_detail_reads_the_note_and_its_chat_without_writing(self):
        before = snapshot(self.root)
        flat = room_read.room(self.root, FLAT)
        self.assertIn("Walk the screen", flat.body)
        self.assertNotIn("goal:", flat.body)
        wire = room_read.room(self.root, WIRE, chat=5)
        self.assertIn("Hook the lantern to the room", wire.body)
        self.assertNotIn("taken_by", wire.body)
        self.assertEqual([(m["at"], m["who"], m["text"]) for m in wire.chat], [("09:00", "Ada", "hello")])
        bare = room_read.room(self.root, f"{DUNGEON}/1-Projects/cli/tasks/bare.md")
        self.assertIn("Bring a broom", bare.body)
        self.assertEqual(snapshot(self.root), before)

    def test_dungeon_pointed_at_directly_is_not_doubled_and_skips_the_parent(self):
        dungeon = self.root / DUNGEON
        rels = [room.rel for room in room_read.rooms(dungeon)]
        self.assertEqual(rels, [
            "1-Projects/cli/tasks/bare.md",
            "1-Projects/cli/tasks/stem-only.md",
            "1-Projects/cli/tasks/wire-scene.md"])
        self.assertEqual(rels.count("1-Projects/cli/tasks/wire-scene.md"), 1)
        parent = [room.rel for room in room_read.rooms(self.root)]
        self.assertEqual(parent.count(WIRE), 1)
        self.assertNotIn(FLAT, rels)

    def test_para_views_see_the_same_buckets_once(self):
        before = snapshot(self.root)
        projects = [row["name"] for row in para.areas(self.root) if row["kind"] == "project"]
        self.assertIn("CLI Avatars", projects)
        self.assertIn("cli", projects)
        self.assertEqual(projects.count("cli"), 1)
        self.assertNotIn("_templates", projects)
        self.assertNotIn("CONTEXT", projects)
        areas = {row["name"]: row for row in para.areas(self.root)}
        self.assertEqual(areas["CLI Avatars"]["goal"], "a desktop overlay")
        self.assertEqual(areas["CLI Avatars"]["next"], "read the vault")
        self.assertEqual(areas["Home"]["kind"], "area")
        waiting = [(row["ref"], row["title"], row["waiting"]) for row in para.waiting(self.root)]
        self.assertEqual(waiting, [
            ("10 - Projects/demo/tasks/hold.md", "Hold the ladder", "a dry day"),
            (WIRE, "Wire the scene", "the sprite sheet")])
        pointed = para.waiting(self.root / DUNGEON)
        self.assertEqual([row["ref"] for row in pointed], ["1-Projects/cli/tasks/wire-scene.md"])
        self.assertEqual(snapshot(self.root), before)

    def test_unlisted_paths_are_not_a_room(self):
        for rel in ("10 - Projects/CONTEXT.md", "10 - Projects/AGENTS.md", "10 - Projects/README.md",
                    "10 - Projects/_templates/Skip Me.md", "10 - Projects/.hidden.md",
                    "10 - Projects/demo/tasks/hold.chat.md", f"{DUNGEON}/1-Projects/cli/tasks/wire-scene.chat.md",
                    f"{DUNGEON}/1-Projects/cli/tasks/.secret.md", "00 - Home/Today.md",
                    "10 - Projects/Linked.md", "../outside.md", "10 - Projects/../../etc/passwd", "/etc/passwd", ""):
            with self.subTest(rel=rel):
                self.assertIsNone(room_read.room(self.root, rel))


class FlexibleVaultServer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls._tmp = Path(tempfile.mkdtemp())
        cls.root = cls._tmp / "RuneIsaRaido"
        build(cls.root)
        cls.httpd = server.make_server(cls.root, port=0)
        cls.port = cls.httpd.server_address[1]
        cls.token = cls.httpd.token
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        shutil.rmtree(cls._tmp, True)

    def ask(self, path, token=True):
        headers = {"Host": f"127.0.0.1:{self.port}"}
        if token:
            headers["X-Lite-Token"] = self.token
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        try:
            conn.request("GET", path, headers=headers)
            reply = conn.getresponse()
            return reply.status, dict(reply.getheaders()), reply.read()
        finally:
            conn.close()

    def test_api_lists_and_reads_the_new_entries_only(self):
        before = snapshot(self.root)
        status, headers, body = self.ask("/api/tasks")
        self.assertEqual(status, 200)
        self.assertIn("default-src 'self'", headers.get("Content-Security-Policy", ""))
        self.assertIn("no-store", headers.get("Cache-Control", ""))
        data = json.loads(body)
        rows = {row["rel"]: row for row in data["tasks"]}
        self.assertEqual(sorted(rows), PARENT_RELS)
        self.assertNotIn("body", rows[WIRE])
        self.assertEqual(rows[FLAT]["title"], "CLI Avatars")
        self.assertEqual(rows["zz_archive/old-tower"]["para"], "zz_archive")
        self.assertTrue(rows[WIRE]["needs_you"])
        self.assertEqual(self.ask("/api/tasks", token=False)[0], 401)
        detail_status, _, detail_body = self.ask("/api/task?rel=" + quote(WIRE, safe="/"))
        self.assertEqual(detail_status, 200)
        detail = json.loads(detail_body)
        self.assertEqual(detail["title"], "Wire the scene")
        self.assertIn("Hook the lantern to the room", detail["body"])
        self.assertEqual(detail["chat"][0]["text"], "hello")
        self.assertEqual(detail["taken_by"], "ember")
        flat_status, _, flat_body = self.ask("/api/task?rel=" + quote(FLAT, safe="/"))
        self.assertEqual(flat_status, 200)
        self.assertIn("Walk the screen", json.loads(flat_body)["body"])
        for rel in (quote("10 - Projects/nope", safe="/"), "../tests", "..%2F..%2Fdashboard_lite",
                    "%2Fetc%2Fpasswd", quote("10 - Projects/../../etc/passwd", safe=""),
                    quote(f"{DUNGEON}/1-Projects/cli/tasks/wire-scene.chat.md", safe="/"),
                    quote("10 - Projects/CONTEXT.md", safe="/"), quote("00 - Home/Today.md", safe="/"), ""):
            with self.subTest(rel=rel):
                self.assertEqual(self.ask(f"/api/task?rel={rel}")[0], 404)
        self.assertEqual(snapshot(self.root), before)


if __name__ == "__main__":
    unittest.main()
