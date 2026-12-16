"""LITE.2: the lite panel's git sync: fetch + fast-forward only, one commit per cycle, offline queue with backoff,
rebase on reconnect, abort and keep the local commit on a conflict. A temp bare repo and two clones, no network."""

import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from dashboard_lite import sync  # noqa: E402

GIT_ENV = {"GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull, "GIT_TERMINAL_PROMPT": "0"}


def git(cwd, *args):
    done = subprocess.run(["git", *args], cwd=str(cwd), capture_output=True, text=True, shell=False, check=False)
    if done.returncode:
        raise AssertionError(f"git {args[0]}: {done.stderr.strip()}")
    return done.stdout.strip()


@unittest.skipUnless(shutil.which("git"), "git is not installed")
class LiteSync(unittest.TestCase):
    def setUp(self):
        patcher = mock.patch.dict(os.environ, GIT_ENV)
        patcher.start()
        self.addCleanup(patcher.stop)
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.bare = self.tmp / "shared.git"
        git(self.tmp, "init", "-q", "--bare", "-b", "main", str(self.bare))
        seed = self.clone("seed")
        (seed / "1-Projects" / "moss-bridge").mkdir(parents=True)
        (seed / "1-Projects" / "moss-bridge" / "chat.md").write_text("### 09:00 · mossbot\nhello\n", encoding="utf-8")
        git(seed, "add", "-A")
        git(seed, "commit", "-q", "-m", "seed")
        git(seed, "push", "-q", "origin", "HEAD:main")
        self.mine = self.clone("mine")
        self.theirs = self.clone("theirs")

    def clone(self, name):
        path = self.tmp / name
        git(self.tmp, "clone", "-q", str(self.bare), str(path))
        git(path, "config", "user.name", "Test Keeper")
        git(path, "config", "user.email", "keeper@example.invalid")
        git(path, "config", "commit.gpgsign", "false")
        return path

    def syncer(self, **config):
        return sync.Syncer(self.mine, sync.Config(**config))

    def write(self, repo, rel, text):
        path = repo / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    def push_from_theirs(self, rel, text):
        git(self.theirs, "pull", "-q", "--ff-only")
        self.write(self.theirs, rel, text)
        git(self.theirs, "add", "-A")
        git(self.theirs, "commit", "-q", "-m", "theirs")
        git(self.theirs, "push", "-q", "origin", "HEAD:main")

    def remote_head(self):
        return git(self.bare, "rev-parse", "main")

    def go_offline(self):
        git(self.mine, "remote", "set-url", "origin", str(self.tmp / "gone.git"))

    def come_back(self):
        git(self.mine, "remote", "set-url", "origin", str(self.bare))

    def test_no_local_changes_fetch_and_fast_forward(self):
        self.push_from_theirs("2-Areas/well/TASK.md", "---\ntitle: Well\n---\n")
        before = self.remote_head()
        status = self.syncer().cycle()
        self.assertEqual(status["state"], "ok")
        self.assertEqual(git(self.mine, "rev-parse", "HEAD"), before)
        self.assertEqual(self.remote_head(), before)
        self.assertTrue(status["last_sync"])
        self.assertTrue((self.mine / "2-Areas" / "well" / "TASK.md").is_file())

    def test_one_commit_per_cycle_only_marked_files(self):
        s = self.syncer()
        s.mark(self.write(self.mine, "1-Projects/moss-bridge/chat.md", "### 09:00 · mossbot\nhello\nmore\n"))
        s.mark(self.write(self.mine, "1-Projects/moss-bridge/TASK.md", "---\ntitle: Moss\n---\n"))
        self.write(self.mine, "stray.txt", "not the panel's")
        base = self.remote_head()
        self.assertEqual(s.cycle()["state"], "ok")
        self.assertEqual(git(self.bare, "rev-list", "--count", f"{base}..main"), "1")
        files = git(self.bare, "show", "--name-only", "--format=", "main").splitlines()
        self.assertEqual(sorted(files), ["1-Projects/moss-bridge/TASK.md", "1-Projects/moss-bridge/chat.md"])
        self.assertIn("?? stray.txt", git(self.mine, "status", "--porcelain"))

    def test_nothing_changed_no_commit_no_push(self):
        s = self.syncer()
        s.mark(self.mine / "1-Projects" / "moss-bridge" / "chat.md")
        with mock.patch.object(sync, "_run", wraps=sync._run) as run:
            s.cycle()
        verbs = [call.args[1][0] for call in run.call_args_list]
        self.assertNotIn("commit", verbs)
        self.assertNotIn("push", verbs)
        self.assertEqual(verbs.count("fetch"), 1)

    def test_offline_queues_counts_and_backs_off(self):
        s = self.syncer(interval_min=10)
        self.go_offline()
        s.mark(self.write(self.mine, "1-Projects/moss-bridge/chat.md", "offline one\n"))
        status = s.cycle()
        self.assertEqual(status["state"], "offline")
        self.assertEqual(status["pending"], 1)
        s.mark(self.write(self.mine, "1-Projects/moss-bridge/TASK.md", "offline two\n"))
        status = s.cycle()
        self.assertEqual(status["pending"], 2)
        self.assertEqual(git(self.mine, "rev-list", "--count", "origin/main..HEAD"), "2")
        delays = [status["next_in_s"]]
        for _ in range(8):
            delays.append(s.cycle()["next_in_s"])
        self.assertEqual(delays[0], 600)
        self.assertGreater(delays[3], 600)
        self.assertEqual(max(delays), sync.BACKOFF_CAP_MIN * 60)
        self.assertEqual(delays, sorted(delays))
        self.come_back()
        status = s.cycle()
        self.assertEqual((status["state"], status["pending"], status["next_in_s"]), ("ok", 0, 600))

    def test_offline_edits_rebase_onto_remote_changes(self):
        s = self.syncer()
        self.go_offline()
        s.mark(self.write(self.mine, "1-Projects/moss-bridge/TASK.md", "mine, offline\n"))
        s.cycle()
        self.push_from_theirs("2-Areas/well/chat.md", "theirs, meanwhile\n")
        self.come_back()
        status = s.cycle()
        self.assertEqual(status["state"], "ok")
        self.assertEqual(git(self.bare, "show", "main:1-Projects/moss-bridge/TASK.md"), "mine, offline")
        self.assertEqual(git(self.bare, "show", "main:2-Areas/well/chat.md"), "theirs, meanwhile")
        self.assertEqual(git(self.bare, "rev-list", "--merges", "--count", "main"), "0")

    def test_real_conflict_aborts_keeps_local_and_stops_pushing(self):
        s = self.syncer()
        self.go_offline()
        s.mark(self.write(self.mine, "1-Projects/moss-bridge/chat.md", "mine\n"))
        s.cycle()
        mine_head = git(self.mine, "rev-parse", "HEAD")
        self.push_from_theirs("1-Projects/moss-bridge/chat.md", "theirs\n")
        theirs_head = self.remote_head()
        self.come_back()
        status = s.cycle()
        self.assertEqual(status["state"], "conflict")
        self.assertTrue(status["notice"])
        self.assertEqual(git(self.mine, "rev-parse", "HEAD"), mine_head)
        self.assertEqual((self.mine / "1-Projects" / "moss-bridge" / "chat.md").read_text(encoding="utf-8"), "mine\n")
        self.assertFalse((self.mine / git(self.mine, "rev-parse", "--git-path", "rebase-merge")).exists())
        self.assertEqual(git(self.mine, "status", "--porcelain"), "")
        self.assertEqual(self.remote_head(), theirs_head)
        with mock.patch.object(sync, "_run", wraps=sync._run) as run:
            self.assertEqual(s.cycle()["state"], "conflict")
        self.assertEqual([c for c in run.call_args_list if c.args[1][0] in ("fetch", "rebase", "push")], [])

    def test_not_a_repo_is_local_only(self):
        plain = self.tmp / "plain"
        plain.mkdir()
        status = sync.Syncer(plain, sync.Config()).cycle()
        self.assertEqual(status["state"], "local")

    def test_manual_refresh_is_rate_limited(self):
        s = self.syncer()
        s.cycle(manual=True)
        with mock.patch.object(sync, "_run", wraps=sync._run) as run:
            s.cycle(manual=True)
        self.assertEqual(run.call_count, 0)


class LiteSyncConfig(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "lite-sync.json"

    def load(self, raw):
        self.path.write_text(raw if isinstance(raw, str) else json.dumps(raw), encoding="utf-8")
        return sync.load_config(self.path)

    def test_defaults_without_a_file(self):
        config = sync.load_config(self.path)
        self.assertEqual((config.interval_min, config.remote, config.branch), (10, "origin", ""))

    def test_interval_and_branch_from_the_file(self):
        config = self.load({"sync_interval_min": 3, "remote": "shared", "branch": "team/board"})
        self.assertEqual((config.interval_min, config.remote, config.branch), (3, "shared", "team/board"))

    def test_hostile_values_fall_back(self):
        for raw in ("{not json", "[1, 2]", "null", {"sync_interval_min": 0}, {"sync_interval_min": -5},
                    {"sync_interval_min": True}, {"sync_interval_min": "10"}, {"sync_interval_min": 1e9},
                    {"sync_interval_min": float("nan")}, {"remote": "--upload-pack=evil"},
                    {"remote": "https://example.invalid/x.git"}, {"branch": "-f"}, {"branch": "a..b"},
                    {"branch": "x/../../y"}, {"branch": "main.lock"}, {"branch": "a b"}, {"branch": 7},
                    "x" * (sync.MAX_CONFIG + 1)):
            with self.subTest(raw=str(raw)[:40]):
                config = self.load(raw)
                self.assertEqual((config.interval_min, config.remote, config.branch), (10, "origin", ""))


if __name__ == "__main__":
    unittest.main()
