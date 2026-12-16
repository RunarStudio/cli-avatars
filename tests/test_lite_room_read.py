"""LITE.1: the lite panel reads room folders (spec TASK.md frontmatter or dev's generated TASK.md) from a test vault;
bad or partial files are listed as unreadable, never raised."""

import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from vault import room_read  # noqa: E402

FIXTURE = ROOT / "tests" / "fixtures" / "lite_vault"


class LiteRoomRead(unittest.TestCase):
    def setUp(self):
        self._tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self._tmp, True)
        self.root = self._tmp / "vault"
        shutil.copytree(FIXTURE, self.root)

    def by_rel(self):
        return {room.rel: room for room in room_read.rooms(self.root)}

    def test_finds_every_room_under_the_four_para_roots_only(self):
        self.assertEqual(sorted(self.by_rel()), [
            "1-Projects/faro/tasks/paint-lantern", "1-Projects/half-written", "1-Projects/lantern-garden",
            "1-Projects/moss-bridge", "1-Projects/odd-signs", "2-Areas/well-keeping", "3-Resources/rune-glossary",
            "4-Archive/old-tower"])

    def test_para_comes_from_the_root_folder(self):
        rooms = self.by_rel()
        self.assertEqual(rooms["1-Projects/lantern-garden"].para, "1-Projects")
        self.assertEqual(rooms["2-Areas/well-keeping"].para, "2-Areas")
        self.assertEqual(rooms["4-Archive/old-tower"].para, "4-Archive")

    def test_spec_frontmatter_and_open_questions(self):
        room = self.by_rel()["1-Projects/lantern-garden"]
        self.assertIsNone(room.error)
        self.assertEqual((room.id, room.title, room.status, room.owner_bot, room.updated),
                         ("LG-01", "Light the lantern garden", "doing", "Ember", "2026-12-14 18:20"))
        self.assertTrue(room.needs_input)
        self.assertEqual(room.questions, [
            {"q": "Warm amber or pale blue for the first row?", "a": "", "done": False},
            {"q": "Paper or glass?", "a": "Paper.", "done": True}])
        self.assertTrue(room.needs_you)

    def test_an_open_question_alone_needs_you(self):
        room = self.by_rel()["1-Projects/moss-bridge"]
        self.assertFalse(room.needs_input)
        self.assertTrue(room.needs_you)

    def test_answered_questions_do_not_need_you(self):
        rooms = self.by_rel()
        self.assertFalse(rooms["2-Areas/well-keeping"].needs_you)
        self.assertFalse(rooms["3-Resources/rune-glossary"].needs_you)
        self.assertEqual([r for r, room in rooms.items() if room.needs_you],
                         ["1-Projects/lantern-garden", "1-Projects/moss-bridge"])

    def test_dev_generated_task_md_reads_too(self):
        room = self.by_rel()["1-Projects/faro/tasks/paint-lantern"]
        self.assertIsNone(room.error)
        self.assertEqual((room.title, room.status, room.id), ("Paint the lantern", "doing", "paint-lantern"))

    def test_a_partial_frontmatter_is_unreadable_not_a_crash(self):
        room = self.by_rel()["1-Projects/half-written"]
        self.assertTrue(room.error)
        self.assertEqual(room.title, "half-written")

    def test_garbled_huge_and_odd_files_are_unreadable(self):
        bad = self.root / "1-Projects"
        (bad / "garbled").mkdir()
        (bad / "garbled" / "TASK.md").write_bytes(b"---\ntitle: \xff\xfe\x00bad\n---\n")
        (bad / "huge").mkdir()
        (bad / "huge" / "TASK.md").write_bytes(b"---\ntitle: big\n---\n" + b"x" * (room_read.MAX_TASK + 1))
        (bad / "dir-task" / "TASK.md").mkdir(parents=True)
        rooms = self.by_rel()
        for rel in ("1-Projects/garbled", "1-Projects/huge"):
            with self.subTest(rel=rel):
                self.assertTrue(rooms[rel].error)
        self.assertNotIn("1-Projects/dir-task", rooms)
        self.assertIsNone(rooms["1-Projects/lantern-garden"].error)

    @unittest.skipIf(os.name == "nt", "symlinks need admin on Windows")
    def test_symlinked_rooms_and_files_are_skipped(self):
        outside = self._tmp / "outside"
        outside.mkdir()
        (outside / "TASK.md").write_text("---\ntitle: secret\n---\n", encoding="utf-8")
        (self.root / "1-Projects" / "linked").symlink_to(outside, target_is_directory=True)
        (self.root / "1-Projects" / "file-link").mkdir()
        (self.root / "1-Projects" / "file-link" / "TASK.md").symlink_to(outside / "TASK.md")
        rooms = self.by_rel()
        self.assertNotIn("1-Projects/linked", rooms)
        self.assertNotIn("1-Projects/file-link", rooms)

    def test_detail_has_body_and_last_chat_messages(self):
        room = room_read.room(self.root, "1-Projects/lantern-garden", chat=2)
        self.assertIn("Hang twelve paper lanterns", room.body)
        self.assertNotIn("needs_input", room.body)
        self.assertEqual([(m["at"], m["who"]) for m in room.chat], [("17:40", "You"), ("18:20", "Ember")])
        self.assertEqual(room.chat[-1]["text"], "# Row one is ready. Amber or blue?")
        self.assertEqual(room.resources, ["hooks.txt"])

    def test_detail_refuses_paths_outside_the_rooms(self):
        for rel in ("../vault/1-Projects/lantern-garden", "1-Projects/../../vault", "/etc", "C:/Windows",
                    "1-Projects\\lantern-garden", "0-Inbox", "1-Projects/lantern-garden/resources", ""):
            with self.subTest(rel=rel):
                self.assertIsNone(room_read.room(self.root, rel))

    def test_a_missing_vault_is_an_empty_list(self):
        self.assertEqual(room_read.rooms(self._tmp / "nowhere"), [])


if __name__ == "__main__":
    unittest.main()
