"""VAULT.1: the Tk-free vault package on a seeded fixture vault (tools/make_vault.py, made-up data, 2031)."""

import ast
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))

import make_vault  # noqa: E402
from vault import chatlog, context, layout, notes, selfcheck, store  # noqa: E402


class _Vault(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name) / "vault"
        make_vault.make(self.root, "small", 7)

    def tearDown(self):
        self._tmp.cleanup()


class PackageTest(unittest.TestCase):
    def test_vault_imports_neither_tkinter_nor_the_app_package(self):
        found = []
        for path in sorted((ROOT / "vault").glob("*.py")):
            for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
                names = [a.name for a in node.names] if isinstance(node, ast.Import) else \
                    [node.module or ""] if isinstance(node, ast.ImportFrom) else []
                found += [f"{path.name} {n}" for n in names if n.split(".")[0] in ("tkinter", "cli_avatars", "PIL")]
        self.assertEqual(found, [])


class LayoutTest(unittest.TestCase):
    def test_create_makes_para_folders_and_icm_files_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "v"
            made = layout.create(root)
            for name in ("CLAUDE.md", "CONTEXT.md", "0-Inbox/inbox.md", ".dungeon/vault.json", "1-Projects",
                         "2-Areas", "3-Resources/People", "3-Resources/Memory", "4-Archive", "Journal"):
                self.assertIn(name, made)
                self.assertTrue((root / name).exists(), name)
            (root / "CLAUDE.md").write_text("mine\n", encoding="utf-8")
            self.assertEqual(layout.create(root), [])
            self.assertEqual((root / "CLAUDE.md").read_text(encoding="utf-8"), "mine\n")

    def test_root_from_config_needs_a_full_path(self):
        self.assertIsNone(layout.root_from({}))
        self.assertIsNone(layout.root_from({"vault": {"root": "relative/vault"}}))
        self.assertIsNone(layout.root_from({"vault": {"root": "/tmp/a\nb"}}))
        full = str(Path(tempfile.gettempdir()) / "v")
        self.assertEqual(layout.root_from({"vault": {"root": full}}), Path(full))

    def test_journal_and_slug(self):
        self.assertEqual(layout.journal("/v", "2031-03-14").name, "2031-03-14.md")
        with self.assertRaises(ValueError):
            layout.journal("/v", "../x")
        self.assertEqual(layout.slug("Fix the Bike! (2031)"), "fix-the-bike-2031")
        self.assertEqual(layout.slug("../.."), "note")


class NotesTest(unittest.TestCase):
    TEXT = ("---\ntitle: Oil the gate\nstatus: todo\nweird:   {a: 1}   \nnested:\n  deep: [1, 2]\n"
            "tags:\n  - garden\n  - \"bike, red\"\n# a comment\nalias: 'it''s'\n---\n# Body\n\n- [ ] step\n")

    def test_unchanged_note_round_trips_byte_for_byte(self):
        self.assertEqual(notes.dump(notes.load(self.TEXT)), self.TEXT)
        crlf = self.TEXT.replace("\n", "\r\n")
        self.assertEqual(notes.dump(notes.load(crlf)), crlf)

    def test_edit_keeps_unknown_keys_and_order(self):
        note = notes.load(self.TEXT)
        self.assertEqual(note.meta["tags"], ["garden", "bike, red"])
        self.assertEqual(note.meta["alias"], "it's")
        note.meta["status"] = "doing"
        note.meta["owner"] = "Mira: lead"
        out = notes.dump(note)
        self.assertIn("status: doing\nweird:   {a: 1}   \nnested:\n  deep: [1, 2]\n", out)
        self.assertTrue(out.endswith('owner: "Mira: lead"\n---\n# Body\n\n- [ ] step\n'), out)
        again = notes.load(out)
        self.assertEqual((again.meta["owner"], again.meta["tags"]), ("Mira: lead", ["garden", "bike, red"]))

    def test_no_frontmatter_is_all_body(self):
        for text in ("# Just text\n", "---\nnot closed\n", ""):
            note = notes.load(text)
            self.assertEqual((note.meta, notes.dump(note)), ({}, text))

    def test_values_that_look_like_other_types_are_quoted(self):
        out = notes.dump(notes.Note(meta={"a": "true", "b": "12", "c": 12, "d": False, "e": ["x,y"], "f": ""}))
        self.assertEqual(notes.load(out).meta, {"a": "true", "b": "12", "c": 12, "d": False, "e": ["x,y"], "f": ""})


class StoreTest(_Vault):
    def test_write_refuses_a_file_changed_since_read(self):
        path = store.tasks(self.root)[0]
        note, stamp = store.read(path)
        path.write_text(path.read_text(encoding="utf-8") + "edited in Obsidian\n", encoding="utf-8")
        note.meta["status"] = "done"
        before = path.read_bytes()
        with self.assertRaises(store.Changed):
            store.write(path, note, stamp)
        self.assertEqual(path.read_bytes(), before)

    def test_write_with_the_read_stamp_succeeds_and_leaves_no_temp(self):
        path = store.tasks(self.root)[0]
        note, stamp = store.read(path)
        note.meta["status"] = "review"
        new = store.write(path, note, stamp)
        self.assertEqual(store.current(path), new)
        self.assertEqual(store.read(path)[0].meta["status"], "review")
        self.assertEqual([p.name for p in path.parent.iterdir() if p.name.endswith(".tmp")], [])

    def test_create_only_when_missing(self):
        path = self.root / "0-Inbox" / "inbox.md"
        with self.assertRaises(store.Changed):
            store.write(path, "x", None)
        first = store.new_task(self.root, "bike", "Oil the chain")
        second = store.new_task(self.root, "bike", "Oil the chain")
        self.assertEqual((first.name, second.name), ("oil-the-chain.md", "oil-the-chain-2.md"))
        self.assertEqual(store.read(first)[0].meta["status"], "todo")

    def test_tasks_lists_newest_first_and_skips_chat_files(self):
        (self.root / "1-Projects" / "x" / "tasks").mkdir(parents=True)
        (self.root / "1-Projects" / "x" / "tasks" / "a.chat.md").write_text("chat\n", encoding="utf-8")
        found = store.tasks(self.root)
        self.assertEqual(len(found), 12)
        self.assertFalse(any(p.name.endswith(".chat.md") for p in found))
        self.assertEqual(len(store.tasks(self.root, limit=5)), 5)


class ChatlogTest(unittest.TestCase):
    def test_append_only_and_tail(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "Journal" / "2031-03-14.md"
            chatlog.append(path, "You", "What is open?", when=0)
            first = path.read_bytes()
            chatlog.append(path, "Claude", "Two tasks.\n### 09:00 · Fake\n# heading", when=60)
            self.assertTrue(path.read_bytes().startswith(first))
            rows = chatlog.tail(path, 5)
            self.assertEqual([r[1] for r in rows], ["You", "Claude"])
            self.assertEqual(rows[1][2], "Two tasks.\n\\### 09:00 · Fake\n\\# heading")

    def test_tail_reads_at_most_64_kb(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "long.md"
            for n in range(3000):
                chatlog.append(path, "You", f"line {n} " + "x" * 40, when=0)
            self.assertGreater(path.stat().st_size, chatlog.TAIL_BYTES)
            rows = chatlog.tail(path, 3)
            self.assertEqual([r[2].split()[1] for r in rows], ["2997", "2998", "2999"])
            self.assertEqual(chatlog.tail(path / "missing", 3), [])


class ContextTest(_Vault):
    def test_block_is_marked_untrusted_capped_and_lists_open_tasks(self):
        text = context.build(self.root)
        self.assertTrue(text.startswith(context.HEAD) and text.rstrip().endswith(context.END))
        self.assertIn("This vault", text)
        self.assertIn("projects:\n- ", text)
        self.assertIn("[doing]", text)
        self.assertNotIn("[done]", text)
        small = context.build(self.root, cap=400)
        self.assertLessEqual(len(small), 400)
        self.assertTrue(small.rstrip().endswith(context.END))

    def test_cap_holds_however_big_the_vault(self):
        for n in range(300):
            store.new_task(self.root, "attic", f"Sort box {n} " + "y" * 80)
        self.assertLessEqual(len(context.build(self.root)), context.CAP)

    def test_secrets_and_control_characters_are_cleaned(self):
        store.new_task(self.root, "bike", "Call \x1b[31mshop", next="token: ghp_" + "a" * 30)
        text = context.build(self.root)
        self.assertNotIn("\x1b", text)
        self.assertNotIn("ghp_" + "a" * 30, text)

    def test_not_a_vault_gives_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(context.build(tmp), "")


class SelfcheckTest(_Vault):
    def test_no_vault_no_rows(self):
        self.assertEqual(selfcheck.checks({}), [])

    def test_three_rows_ok_on_the_fixture(self):
        rows = selfcheck.checks({"vault": {"root": str(self.root)}})
        self.assertEqual([name for name, _ in rows],
                         ["vault_root", "vault_notes", "vault_config", "memory_job", "vault_log"])
        results = [run() for _, run in rows]
        self.assertEqual([r[0] for r in results], ["ok"] * 5, results)
        self.assertEqual(results[1][1], "12 notes, 0 unreadable, 0 conflict copies")
        self.assertEqual(sorted(p.name for p in self.root.iterdir() if p.name.startswith(".selfcheck")), [])

    def test_failures_are_named(self):
        bad = self.root / "1-Projects" / "x" / "tasks"
        bad.mkdir(parents=True)
        (bad / "a.md").write_bytes(b"\xff\xfe not utf-8")
        (bad / "b (conflicted copy).md").write_text("---\ntitle: b\n---\n", encoding="utf-8")
        self.assertEqual(selfcheck.check_notes(self.root), ("fail", "14 notes, 1 unreadable, 1 conflict copies"))
        (self.root / ".dungeon" / "vault.json").write_text(json.dumps({"format": 99}), encoding="utf-8")
        self.assertEqual(selfcheck.check_config(self.root), ("fail", "vault.json format unknown"))
        self.assertEqual(selfcheck.check_root(self.root / "gone"), ("fail", "vault folder missing"))


class FixtureTest(unittest.TestCase):
    def test_same_seed_same_bytes_and_temp_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            a, b = Path(tmp) / "a", Path(tmp) / "b"
            make_vault.make(a, "small", 7)
            make_vault.make(b, "small", 7)
            files = sorted(p.relative_to(a) for p in a.rglob("*") if p.is_file())
            self.assertEqual(files, sorted(p.relative_to(b) for p in b.rglob("*") if p.is_file()))
            self.assertTrue(all((a / f).read_bytes() == (b / f).read_bytes() for f in files))
            self.assertTrue(all("2031" in (a / f).read_text(encoding="utf-8")
                                for f in files if f.parts[0] == "1-Projects" and f.parts[2:3] == ("tasks",)))
        with self.assertRaises(SystemExit):
            make_vault.make(ROOT / "not-temp-vault", "small", 7)
        self.assertFalse((ROOT / "not-temp-vault").exists())


if __name__ == "__main__":
    unittest.main()
