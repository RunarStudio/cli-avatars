"""test_layers: AST import rules. Each rule must also fail on a planted violation."""

import tempfile
import unittest
from pathlib import Path

from v3.tools import rules

REPO = Path(__file__).resolve().parents[2]


def fake(files):
    tmp = tempfile.TemporaryDirectory()
    root = Path(tmp.name)
    for rel, text in files.items():
        p = root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
    return tmp, root


class RealTree(unittest.TestCase):
    def test_layers_clean(self):
        self.assertEqual([str(v) for v in rules.layer_violations(REPO)], [])


class PlantedViolations(unittest.TestCase):
    def rules_for(self, files):
        tmp, root = fake(files)
        self.addCleanup(tmp.cleanup)
        return {v.rule for v in rules.layer_violations(root)}

    def test_tkinter_forbidden_anywhere(self):
        for src in ("import tkinter", "from tkinter import ttk", "import tkinter.ttk as t"):
            with self.subTest(src):
                self.assertIn("layers:forbidden-import", self.rules_for({"v3/front/x.py": src}))

    def test_v2_package_forbidden(self):
        for src in ("import cli_avatars", "from cli_avatars.world import scanner", "import cli_avatars_emit"):
            with self.subTest(src):
                self.assertIn("layers:forbidden-import", self.rules_for({"v3/tools/x.py": src}))

    def test_v2_root_module_forbidden(self):
        found = self.rules_for({"overlay.py": "", "v3/tools/x.py": "import overlay"})
        self.assertIn("layers:imports-v2", found)

    def test_core_cannot_import_upper_layers(self):
        for src in (
            "import v3.back.server",
            "from v3.adapters import registry",
            "from v3.front import x",
            "from ..back import hub",
            "from .. import adapters",
        ):
            with self.subTest(src):
                self.assertIn("layers:core-imports-upper-layer", self.rules_for({"v3/core/x.py": src}))

    def test_core_may_import_core_and_stdlib(self):
        src = "import json\nfrom . import models\nfrom v3.core import atomic\nfrom .models import Task\n"
        self.assertEqual(self.rules_for({"v3/core/x.py": src}), set())

    def test_core_rejects_other_third_party(self):
        self.assertIn("layers:core-not-stdlib", self.rules_for({"v3/core/x.py": "import psutil"}))

    def test_back_only_reaches_registries(self):
        self.assertIn("layers:back-imports-concrete", self.rules_for({"v3/back/x.py": "from v3.adapters.claude import hooks"}))
        self.assertIn("layers:back-imports-concrete", self.rules_for({"v3/back/x.py": "from ..adapters import claude"}))
        self.assertEqual(self.rules_for({"v3/back/x.py": "from v3.adapters import registry\nfrom v3.core import models"}), set())

    def test_adapters_may_use_psutil(self):
        self.assertEqual(self.rules_for({"v3/adapters/a/x.py": "import psutil\nfrom v3.core import models"}), set())

    def test_violation_text_has_location_and_rule(self):
        tmp, root = fake({"v3/core/x.py": "\nimport v3.back"})
        self.addCleanup(tmp.cleanup)
        (v,) = rules.layer_violations(root)
        self.assertEqual((v.path, v.line), ("v3/core/x.py", 2))
        self.assertEqual(str(v), "v3/core/x.py:2 [layers:core-imports-upper-layer]")


if __name__ == "__main__":
    unittest.main()
