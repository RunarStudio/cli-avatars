"""SECOND-BRAIN.1 phase 8, limit L5: two writers on one vault (the app twice on one PC, two PCs on a synced folder).
Made-up vault, temp folders only. No Tk."""

from __future__ import annotations

import shutil
import sys
import tempfile
import time
import unittest
from contextlib import nullcontext
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))

import make_vault  # noqa: E402
from board.model import new_event  # noqa: E402
from cli_avatars.desktop import single_instance  # noqa: E402
from events import EventRejected  # noqa: E402
from vault import fold, jobs, layout, memjob  # noqa: E402
from vault import log as vlog  # noqa: E402
from vault.board import VaultStore  # noqa: E402

NOON = time.mktime((2031, 4, 9, 12, 0, 0, 0, 0, -1))


class TwoWriters(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.root = self.tmp / "vault"
        make_vault.make(self.root, "small", 7)
        self.project = sorted(p.name for p in (self.root / layout.PROJECTS).iterdir())[0]
        self.config = {"vault": {"root": str(self.root)}}

    def store(self, pc: str) -> VaultStore:
        data = self.tmp / f"data-{pc}"
        data.mkdir(exist_ok=True)
        return VaultStore(self.root, data)

    def test_a_second_start_on_one_pc_hands_over_to_the_first(self):
        data = self.tmp / "data"
        first = single_instance.acquire(data, port=1)
        self.addCleanup(first.release)
        self.assertIsNotNone(first)
        self.assertIsNone(single_instance.acquire(data, port=2))
        self.assertEqual(single_instance.holder(data)["port"], 1)

    def test_two_stores_on_one_folder_lose_no_update(self):
        a, b = self.store("pc-a"), self.store("pc-b")
        card = a.list(self.project)[0]

        def b_syncs_in_meanwhile(c):
            # the other PC's board lock is not this PC's: a synced folder carries only the note
            with patch("board.store.directory_lock", lambda *_a, **_k: nullcontext()):
                b.update(card["id"], lambda d: ({**d, "title": "Paint the shed (from pc-b)"}, []))
            return {**c, "column": "review"}, [new_event("moved", "daniel", c["id"], **{"from": c["column"],
                                                                                          "to": "review"})]

        with self.assertRaises(EventRejected) as caught:
            a.update(card["id"], b_syncs_in_meanwhile)
        self.assertEqual(caught.exception.reason, "changed")
        a.update(card["id"], lambda c: ({**c, "column": "review"}, []))
        final = self.store("pc-c").get(card["id"])
        self.assertEqual((final["title"], final["column"]), ("Paint the shed (from pc-b)", "review"))

    def test_each_pc_writes_its_own_log_file(self):
        for pc in ("pc-a", "pc-b"):
            self.assertTrue(vlog.write(self.root, "app", "selfcheck", pc=pc, now=NOON))
        names = sorted(p.name for p in (self.root / vlog.DIR).glob("*.jsonl"))
        month = time.strftime("%Y-%m", time.localtime(NOON))
        self.assertEqual(names, [f"{month}.pc-a.jsonl", f"{month}.pc-b.jsonl"])

    def test_only_the_keeper_folds(self):
        learn = self.root / fold.LEARNINGS
        learn.mkdir(parents=True, exist_ok=True)
        for n, source in enumerate(("garden", "balcony", "roses")):
            (learn / f"l{n}.md").write_text(
                f"# l{n}\n- Water the tomatoes early #watering (learning, [[Topics/home/{source}]], 2031-03-0{n + 1})\n",
                encoding="utf-8")
        clocks = {pc: jobs.Clock(self.root, pc=pc, now=lambda: NOON) for pc in ("pc-a", "pc-b")}
        for clock in clocks.values():
            memjob.register(clock, self.config, self.root)
        self.assertEqual(clocks["pc-a"].tick(), [memjob.NAME])
        self.assertEqual(clocks["pc-b"].tick(), [])
        self.assertEqual([p.name for p in (self.root / fold.THEMES).glob("*.md")], ["watering.md"])
        self.assertNotIn(memjob.NAME, jobs.read_state(self.root, "pc-b"))
        self.assertFalse(clocks["pc-b"].run_now(memjob.NAME))


if __name__ == "__main__":
    unittest.main()
