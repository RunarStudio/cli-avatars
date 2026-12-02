"""A song scored before the bar fix (score version 2) redoes only its score."""
from __future__ import annotations

import unittest

from dtk.process.pipeline import STAGES, stale


class BarsVersionTest(unittest.TestCase):
    def test_score_version_2_is_stale_alone(self):
        meta = {"stages": {s.name: {"version": 2 if s.name == "score" else s.version} for s in STAGES}}
        self.assertEqual(stale(meta), ["score"])


if __name__ == "__main__":
    unittest.main()
