"""DUNGEON-MAP.4: a room is a folder a clean agent can work from (TASK.md, chat.md, resources/, tools.md), made on
demand; a vault of single notes loads and draws as before; a room's session runs in its folder with it as context."""

import hashlib
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))

import make_vault  # noqa: E402
from cli_avatars.app import first_run, tiers, vault_atelier  # noqa: E402
from cli_avatars.app import room_place as rp  # noqa: E402
from vault import board, chatlog, context, forum, orders, rituals, room_folder  # noqa: E402


def _tree(root: Path) -> dict:
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in sorted(root.rglob("*")) if p.is_file()}


class _Vault(unittest.TestCase):
    def setUp(self):
        self._tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self._tmp, True)
        self.root = self._tmp / "vault"
        self.data = self._tmp / "data"
        self.data.mkdir()
        self.config = {"vault": {"root": str(self.root)}}
        self.root.mkdir()
        from vault import layout

        layout.create(self.root)
        self.note = self.root / "1-Projects" / "faro" / "tasks" / "paint-the-lantern.md"
        self.note.parent.mkdir(parents=True)
        self.note.write_text("---\ntitle: Paint the lantern\nstatus: doing\nnext: buy red paint\n"
                             "done-when: the lantern glows red\n---\n# Paint the lantern\n\nTwo coats, dry overnight.\n",
                             encoding="utf-8")


class FolderTest(_Vault):
    def test_a_room_folder_round_trip(self):
        folder = room_folder.ensure(self.note)
        self.assertEqual(folder, self.note.parent / "paint-the-lantern")
        self.assertEqual(sorted(p.name for p in folder.iterdir()), ["TASK.md", "chat.md", "resources", "tools.md"])
        self.assertTrue((folder / "resources").is_dir())
        task = (folder / "TASK.md").read_text(encoding="utf-8")
        for words in ("Paint the lantern", "doing", "buy red paint", "the lantern glows red", "Two coats",
                      "paint-the-lantern.md"):
            self.assertIn(words, task)
        self.assertEqual(task.count("# Paint the lantern"), 1)
        self.assertIn("TASK.md", (folder / "tools.md").read_text(encoding="utf-8"))
        self.assertTrue(self.note.is_file())
        chatlog.append(room_folder.chat(self.note), "You", "Which red?")
        chatlog.append(room_folder.chat(self.note), "Claude", "Lantern red.")
        self.assertEqual([(w, t) for _, w, t in chatlog.tail(folder / "chat.md")],
                         [("You", "Which red?"), ("Claude", "Lantern red.")])

    def test_ensure_again_refreshes_task_md_and_keeps_the_user_s_files(self):
        folder = room_folder.ensure(self.note)
        (folder / "tools.md").write_text("# Mine\n\nUse the small brush.\n", encoding="utf-8")
        (folder / "resources" / "swatch.txt").write_text("red", encoding="utf-8")
        chatlog.append(folder / "chat.md", "You", "kept")
        self.note.write_text(self.note.read_text(encoding="utf-8").replace("status: doing", "status: review"),
                             encoding="utf-8")
        room_folder.ensure(self.note)
        self.assertIn("review", (folder / "TASK.md").read_text(encoding="utf-8"))
        self.assertEqual((folder / "tools.md").read_text(encoding="utf-8"), "# Mine\n\nUse the small brush.\n")
        self.assertEqual((folder / "resources" / "swatch.txt").read_text(encoding="utf-8"), "red")
        self.assertEqual([t for _, _, t in chatlog.tail(folder / "chat.md")], ["kept"])

    def test_the_old_thread_moves_into_the_folder_and_every_reader_follows(self):
        old = self.note.with_name("paint-the-lantern.chat.md")
        chatlog.append(old, "board", "moved todo → doing")
        self.assertEqual(board.chat_path(self.note), old)
        folder = room_folder.ensure(self.note)
        self.assertFalse(old.exists())
        self.assertEqual(board.chat_path(self.note), folder / "chat.md")
        chatlog.append(board.chat_path(self.note), "board", "progress 1 → 2")
        _row, _body, entries = forum.thread(self.note)
        self.assertEqual([t for _, _, t in entries], ["moved todo → doing", "progress 1 → 2"])

    def test_find_a_task_room_s_note_and_a_project_room_is_its_folder(self):
        self.assertEqual(room_folder.find(self.root, "paint-the-lantern"), self.note)
        self.assertIsNone(room_folder.find(self.root, "nope"))
        self.assertIsNone(room_folder.find(self.root, "../faro"))
        context_md = self.root / "1-Projects" / "faro" / "CONTEXT.md"
        context_md.write_text("---\ngoal: a lit porch\n---\n# Faro\n", encoding="utf-8")
        folder = room_folder.ensure(context_md)
        self.assertEqual(folder, context_md.parent)
        self.assertIn("a lit porch", (folder / "TASK.md").read_text(encoding="utf-8"))
        self.assertTrue((folder / "tools.md").is_file() and (folder / "resources").is_dir())

    def test_archive_and_close_take_the_folder_along(self):
        folder = room_folder.ensure(self.note)
        self.note.write_text(self.note.read_text(encoding="utf-8").replace("status: doing", "status: done"),
                             encoding="utf-8")
        rituals.archive(self.root, 4_000_000_000.0, days=0)
        moved = self.root / "4-Archive" / "faro" / "tasks"
        self.assertTrue((moved / "paint-the-lantern.md").is_file())
        self.assertTrue((moved / "paint-the-lantern" / "TASK.md").is_file())
        self.assertFalse(folder.exists())

    def test_room_close_takes_the_folder_along(self):
        folder = room_folder.ensure(self.note)
        orders._apply(self.root, "ROOM close", ["paint-the-lantern"], {"undo": []})
        self.assertFalse(folder.exists())
        self.assertTrue((self.root / "4-Archive" / "faro" / "tasks" / "paint-the-lantern" / "chat.md").is_file())


class OldVaultTest(unittest.TestCase):
    def setUp(self):
        self._tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self._tmp, True)
        self.addCleanup(rp.configure, None)
        self.root = self._tmp / "vault"
        make_vault.make(self.root, "small", 7)

    def test_loading_an_old_vault_writes_nothing(self):
        before = _tree(self.root)
        forum.threads(self.root)
        context.build(self.root)
        vault_atelier.AtelierRooms(self.root).layout(100.0)
        board.VaultStore(self.root, self._tmp / "data").list("bike")
        self.assertEqual(_tree(self.root), before)

    def test_the_map_is_the_same_before_and_after_room_folders(self):
        def digest():
            layout = vault_atelier.AtelierRooms(self.root).layout(100.0)
            return hashlib.sha256(json.dumps(layout, sort_keys=True, default=list).encode()).hexdigest()

        before = digest()
        for row in forum.active(self.root, 92):
            chatlog.append(row.path.with_name(row.path.stem + ".chat.md"), "board", "a line")
            room_folder.ensure(row.path)
        self.assertEqual(digest(), before)


class SessionTest(_Vault):
    def test_a_fresh_room_session_gets_its_folder_as_context_on_claude_and_grok(self):
        (self.note.with_name("paint-the-lantern.chat.md")).write_text("", encoding="utf-8")
        for cli in ("claude", "grok"):
            fields = tiers.launch(self.data, self.config, "task:paint-the-lantern", cli, fresh=True)
            folder = self.note.parent / "paint-the-lantern"
            self.assertEqual(Path(fields["journal"]), folder / "chat.md")
            self.assertIn(str(folder), fields["role"])
            self.assertIn("Two coats", fields["role"])
            self.assertIn("tools.md", fields["role"])
            self.assertIn(tiers.ROLE_HEAD, fields["role"])
            again = tiers.launch(self.data, self.config, "task:paint-the-lantern", cli, fresh=False)
            self.assertEqual(Path(again["journal"]), folder / "chat.md")
            self.assertNotIn("Two coats", again["role"])

    def test_the_room_s_chat_md_keeps_the_thread_across_sessions(self):
        for prompt, reply in (("Which red?", "Lantern red."), ("Done?", "One coat left.")):
            fields = tiers.launch(self.data, self.config, "task:paint-the-lantern", "claude", fresh=True)
            request = SimpleNamespace(on_line=lambda _line: None, cli="claude", model=None, tier="topic", **{
                k: v for k, v in fields.items() if k in ("journal", "vault")})
            line = tiers.watch(request, prompt)
            line(json.dumps({"type": "assistant", "message": {"content": [{"type": "text", "text": reply}]}}))
            line(json.dumps({"type": "result", "subtype": "success", "is_error": False}))
        rows = chatlog.tail(self.note.parent / "paint-the-lantern" / "chat.md", 10)
        self.assertEqual([t for _, _, t in rows], ["Which red?", "Lantern red.", "Done?", "One coat left."])
        self.assertFalse((self.note.parent / ".dungeon").exists())
        self.assertFalse((self.root / "1-Projects" / ".dungeon").exists())

    def test_a_room_with_no_folder_runs_in_its_room_folder(self):
        picked = []
        pane = SimpleNamespace(room_id="task:paint-the-lantern", _status=lambda _t: None,
                               window=SimpleNamespace(_config=lambda: self.config),
                               pick_folder=lambda ask: picked.append(ask()) or "room")
        first_run.pane_folder(pane)
        self.assertEqual(Path(picked[0]), self.note.parent / "paint-the-lantern")
        self.assertTrue((Path(picked[0]) / "TASK.md").is_file())

    def test_other_rooms_and_no_vault_keep_today_s_launch(self):
        plain = tiers.launch(self.data, {}, "task:paint-the-lantern", "claude", fresh=True)
        self.assertNotIn("journal", plain)
        other = tiers.launch(self.data, self.config, "task:nope", "claude", fresh=True)
        self.assertNotIn("journal", other)
        self.assertFalse((self.note.parent / "paint-the-lantern").exists())


if __name__ == "__main__":
    unittest.main()
