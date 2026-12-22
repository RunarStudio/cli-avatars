"""test_no_engine_literals_in_hub: core and back never name an engine."""

import tempfile
import unittest
from pathlib import Path

from v3.tools import rules

REPO = Path(__file__).resolve().parents[2]


def scan(files):
    tmp = tempfile.TemporaryDirectory()
    root = Path(tmp.name)
    for rel, text in files.items():
        p = root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
    try:
        return rules.engine_literal_violations(root)
    finally:
        tmp.cleanup()


class RealTree(unittest.TestCase):
    def test_hub_is_engine_agnostic(self):
        self.assertEqual([str(v) for v in rules.engine_literal_violations(REPO)], [])


class PlantedViolations(unittest.TestCase):
    def test_string_literal_in_core_and_back(self):
        for layer in ("core", "back"):
            with self.subTest(layer):
                found = scan({f"v3/{layer}/x.py": 'if source == "grok":\n    pass\n'})
                self.assertEqual([(v.line, v.rule) for v in found], [(1, "engine-literal-in-hub")])

    def test_every_engine_name_is_caught(self):
        for name in rules.ENGINE_NAMES:
            with self.subTest(name):
                self.assertTrue(scan({"v3/core/x.py": f'X = "{name}"\n'}))

    def test_embedded_and_case_variants(self):
        self.assertTrue(scan({"v3/core/x.py": 'P = "~/.claude/projects"\n'}))
        self.assertTrue(scan({"v3/core/x.py": 'P = "Cursor"\n'}))

    def test_identifiers_are_caught(self):
        for src in ("claude_hook = 1\n", "def parse_grok(): pass\n", "x.cursor_state\n", "def f(fleet): pass\n"):
            with self.subTest(src):
                self.assertTrue(scan({"v3/back/x.py": src}))

    def test_adapters_are_exempt(self):
        self.assertEqual(scan({"v3/adapters/claude/hooks.py": 'ID = "claude"\n'}), [])

    def test_docstrings_and_comments_are_not_code(self):
        src = '"""Module note about claude."""\n# grok comment\ndef f():\n    """cursor docs"""\n    return 1\n'
        self.assertEqual(scan({"v3/core/x.py": src}), [])

    def test_words_that_merely_contain_a_name_are_fine(self):
        self.assertEqual(scan({"v3/core/x.py": 'X = "manually"\nY = "fleeting"\n'}), [])


if __name__ == "__main__":
    unittest.main()
