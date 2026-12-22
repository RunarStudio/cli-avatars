"""test_no_id_slicing: S4. No [:8] or other short-prefix slicing of ids in v3/."""

import tempfile
import unittest
from pathlib import Path

from v3.tools import rules

REPO = Path(__file__).resolve().parents[2]


def scan(src):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        p = root / "v3" / "back" / "x.py"
        p.parent.mkdir(parents=True)
        p.write_text(src, encoding="utf-8")
        return rules.id_slicing_violations(root)


class RealTree(unittest.TestCase):
    def test_no_id_slicing_in_v3(self):
        self.assertEqual([str(v) for v in rules.id_slicing_violations(REPO)], [])


class PlantedViolations(unittest.TestCase):
    def test_slice_8_always_flagged(self):
        for src in ("x[:8]\n", "x[0:8]\n", "value.strip()[:8]\n"):
            with self.subTest(src):
                self.assertEqual([v.rule for v in scan(src)], ["id-slicing"])

    def test_short_slice_of_id_like_value_flagged(self):
        for src in ("session_id[:4]\n", "bot_key[:12]\n", "self.sid[:6]\n", "uuid[:16]\n"):
            with self.subTest(src):
                self.assertTrue(scan(src))

    def test_unrelated_slices_allowed(self):
        for src in ("title[:10]\n", "items[:5]\n", "session_id[9:]\n", "session_id[:32]\n", "x[1:8]\n", "text[:n]\n"):
            with self.subTest(src):
                self.assertEqual(scan(src), [])

    def test_location_reported(self):
        (v,) = scan("a = 1\nb = sid[:8]\n")
        self.assertEqual(v.line, 2)


if __name__ == "__main__":
    unittest.main()
