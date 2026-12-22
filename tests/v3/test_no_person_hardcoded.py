"""test_no_person_hardcoded: no personal paths, secrets, hosts or names in v3/ and tests/v3/.

Planted samples are assembled at runtime so this file never contains them.
"""

import getpass
import tempfile
import unittest
from pathlib import Path

from v3.tools import rules

REPO = Path(__file__).resolve().parents[2]
BS = "\\"


def scan(line, extra_terms=(), env=None, where="v3/core/x.py"):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        p = root / where
        p.parent.mkdir(parents=True)
        p.write_text(line + "\n", encoding="utf-8")
        return rules.person_violations(root, extra_terms, env or {"CAV3_HOME": str(root / "nodata")})


class RealTree(unittest.TestCase):
    def test_repo_has_no_personal_data(self):
        self.assertEqual([str(v) for v in rules.person_violations(REPO)], [])

    def test_scans_both_v3_and_tests(self):
        self.assertTrue(scan("p = '" + "C:" + BS + "Users" + BS + "someone'", where="tests/v3/x.py"))


class PlantedViolations(unittest.TestCase):
    def rule_ids(self, line, **kw):
        return {v.rule for v in scan(line, **kw)}

    def test_windows_user_paths(self):
        for sep in (BS, BS * 2, "/"):
            with self.subTest(sep):
                self.assertIn("user-path-windows", self.rule_ids("p = '" + "D:" + sep + "Users" + sep + "someone" + sep + "x'"))

    def test_unix_user_paths(self):
        self.assertIn("user-path-home", self.rule_ids("p = '/" + "home/someone/x'"))
        self.assertIn("user-path-mac", self.rule_ids("p = '/" + "Users/someone/x'"))

    def test_email(self):
        self.assertIn("email", self.rule_ids("m = '" + "someone" + "@" + "example.com'"))

    def test_tailnet_host_and_ip(self):
        self.assertIn("tailnet-host", self.rule_ids("h = '" + "box.tail1234" + ".ts" + ".net'"))
        self.assertIn("tailnet-ip", self.rule_ids("h = '" + ".".join(["100", "101", "2", "3"]) + "'"))
        self.assertIn("tailnet-ip", self.rule_ids("h = '" + ".".join(["100", "64", "0", "1"]) + "'"))

    def test_non_tailnet_ips_allowed(self):
        for ip in ("127.0.0.1", "100.63.0.1", "100.128.0.1", "192.168.1.5", "1.100.64.0.1"):
            with self.subTest(ip):
                self.assertNotIn("tailnet-ip", self.rule_ids(f"h = '{ip}'"))

    def test_token_forms(self):
        body = "A1b2C3d4E5f6G7h8I9j0"
        for prefix in ("ntn" + "_", "secret" + "_", "sk" + "-", "ghp" + "_", "gho" + "_"):
            with self.subTest(prefix):
                self.assertIn("token-form", self.rule_ids(f"t = '{prefix}{body}'"))

    def test_short_lookalikes_are_not_tokens(self):
        self.assertNotIn("token-form", self.rule_ids("t = 'secrets/web_token'"))
        self.assertNotIn("token-form", self.rule_ids("t = 'sk-x'"))

    def test_runtime_user_name_as_whole_word(self):
        user = getpass.getuser()
        if len(user) < 3 or user.lower() in rules._GENERIC_IDENTITIES:
            self.skipTest("system user name is generic")
        self.assertIn("identity-word", self.rule_ids(f"owner = '{user}'"))
        self.assertNotIn("identity-word", self.rule_ids(f"owner = 'x{user}y'"))

    def test_denylist_from_data_dir(self):
        with tempfile.TemporaryDirectory() as data:
            (Path(data) / "denylist.txt").write_text("# comment\nzebra-corp\n", encoding="utf-8")
            env = {"CAV3_HOME": data}
            self.assertIn("denylist-term", self.rule_ids("c = 'Zebra-Corp internal'", env=env))
            self.assertNotIn("denylist-term", self.rule_ids("c = 'comment'", env=env))

    def test_extra_terms(self):
        self.assertIn("denylist-term", self.rule_ids("c = 'foo bar'", extra_terms=[("denylist-term", "foo bar")]))

    def test_message_never_contains_the_value(self):
        secret = "ntn" + "_" + "Zq9" * 6
        (v,) = scan(f"t = '{secret}'")
        self.assertNotIn(secret, str(v))
        self.assertEqual((v.path, v.line, v.rule), ("v3/core/x.py", 1, "token-form"))

    def test_clean_line(self):
        self.assertEqual(scan("x = 1  # nothing personal"), [])

    def test_data_dir_resolution(self):
        self.assertEqual(rules.data_dir({"CAV3_HOME": "x"}), Path("x"))
        self.assertEqual(rules.data_dir({"LOCALAPPDATA": "base"}), Path("base") / "cli-avatars-v3")


if __name__ == "__main__":
    unittest.main()
