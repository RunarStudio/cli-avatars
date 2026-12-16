"""IDLE-DUNGEON: the vault board reads a task note again only when it changed (mtime, size). No Tk."""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from vault import layout  # noqa: E402
from vault import store as files  # noqa: E402
from vault.board import VaultStore  # noqa: E402


class BoardReadsOnce(unittest.TestCase):
    def setUp(self):
        self._tmp = Path(tempfile.mkdtemp(prefix="board-cache-"))
        self.root = self._tmp / "vault"
        layout.create(self.root)
        self.tasks = self.root / layout.PROJECTS / "faro" / "tasks"
        self.tasks.mkdir(parents=True)
        for n in range(5):
            (self.tasks / f"lamp-{n}.md").write_text(f"---\ntitle: Lamp {n}\nstatus: doing\n---\nOil.\n",
                                                      encoding="utf-8")
        self.data = self._tmp / "data"
        self.board = VaultStore(self.root, self.data)

    def tearDown(self):
        shutil.rmtree(self._tmp, ignore_errors=True)

    def reads(self, fn):
        real, seen = files.read, []

        def counted(path):
            seen.append(Path(path).name)
            return real(path)

        with patch.object(files, "read", counted):
            out = fn()
        return out, seen

    def test_an_unchanged_note_is_not_read_again_by_any_store(self):
        first, seen = self.reads(lambda: self.board.list("faro"))
        self.assertEqual(len(seen), 5)
        again, seen = self.reads(lambda: VaultStore(self.root, self.data).list("faro"))
        self.assertEqual(seen, [])
        self.assertEqual(again, first)

    def test_a_changed_note_is_read_again_and_wins(self):
        self.board.list("faro")
        note = self.tasks / "lamp-2.md"
        stat = note.stat()
        note.write_text("---\ntitle: Lamp two, lit\nstatus: review\n---\nOil.\n", encoding="utf-8")
        os.utime(note, ns=(stat.st_atime_ns, stat.st_mtime_ns + 2_000_000_000))
        cards, seen = self.reads(lambda: self.board.list("faro"))
        self.assertEqual(seen, ["lamp-2.md"])
        self.assertIn("Lamp two, lit", {c["title"] for c in cards})

    def test_a_caller_editing_its_list_does_not_touch_the_next_one(self):
        self.board.list("faro")[0]["labels"].append("smudge")
        self.assertNotIn("smudge", self.board.list("faro")[0]["labels"])

    def test_an_update_from_a_fresh_store_edits_the_same_note(self):
        self.board.list("faro")
        fresh = VaultStore(self.root, self.data)
        card = fresh.list("faro")[0]
        fresh.update(card["id"], lambda c: ({**c, "column": "review"}, []))
        self.assertEqual(len(list(self.tasks.glob("*.md"))), 5)
        self.assertEqual(VaultStore(self.root, self.data).get(card["id"])["column"], "review")
        self.assertEqual({c["id"]: c["column"] for c in self.board.list("faro")}[card["id"]], "review")

    def test_a_note_head_is_opened_again_only_when_it_changed(self):
        import builtins

        note, real, opened = self.tasks / "lamp-1.md", builtins.open, []

        def counted(path, *args, **kwargs):
            opened.append(Path(path).name)
            return real(path, *args, **kwargs)

        with patch("builtins.open", counted):
            first = files.head(note).meta["title"]
            files.head(note).meta["title"] = "smudge"
            again = files.head(note).meta["title"]
            note.write_text("---\ntitle: Lamp one, trimmed\n---\n", encoding="utf-8")
            changed = files.head(note).meta["title"]
        self.assertEqual((first, again, changed), ("Lamp 1", "Lamp 1", "Lamp one, trimmed"))
        self.assertEqual(opened.count("lamp-1.md"), 2)


if __name__ == "__main__":
    unittest.main()
