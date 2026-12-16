"""LITE.2: the lite panel's background git sync. The panel always reads and writes the local copy; this keeps it in
step with the shared branch.

One cycle every N minutes (``lite-sync.json`` in the app data dir, 10 by default). Files the panel wrote
(``mark``) become ONE commit per cycle; then fetch, rebase the local commits onto the remote branch and push. No
local commits: fetch and fast-forward only. Nothing to send: no push. No network: commits wait for the next cycle and
the interval grows after a few failures in a row. A rebase conflict is aborted, the local commit is kept and pushing
stops until a manual refresh. Never force, never reset; git output is never shown or logged (it can carry a URL).
An HTTPS remote that refuses the stored credential (see ``login``) sets the "auth" state, not offline backoff.
"""

from __future__ import annotations

import json
import math
import os
import re
import subprocess
import sys
import threading
import time
from dataclasses import dataclass
from pathlib import Path

DEFAULT_INTERVAL_MIN = 10
MAX_INTERVAL_MIN = 24 * 60
BACKOFF_AFTER = 3
BACKOFF_CAP_MIN = 60
MANUAL_GAP_S = 15
MAX_CONFIG = 16 * 1024
GIT_TIMEOUT_S = 60
CONFIG_NAME = "lite-sync.json"
_REMOTE = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}")
_BRANCH = re.compile(r"[A-Za-z0-9][A-Za-z0-9._/-]{0,99}")
_AUTH = re.compile(r"Authentication failed|could not read (Username|Password)|HTTP Basic: Access denied"
                   r"|requested URL returned error: 40[13]")
AUTH_FAILED = -401
NOTICES = {
    "conflict": "Conflict: the shared copy changed the same lines. Your edits are kept here and not sent; "
                "resolve it in git, then press refresh.",
    "blocked": "Other local edits block the update; nothing was lost.",
    "detached": "The vault is not on a branch, so sync is off.",
    "commit": "Could not commit here (is git's user.name / user.email set?). Your edits are kept.",
    "local": "Not a git folder: the panel works on the local files only.",
    "auth": "Bitbucket pide iniciar sesión: entra con tu correo y un token de API.",
}


@dataclass(frozen=True)
class Config:
    interval_min: float = DEFAULT_INTERVAL_MIN
    remote: str = "origin"
    branch: str = ""


def config_path() -> Path:
    from events import app_data_dir
    return app_data_dir() / CONFIG_NAME


def _good_branch(value: object) -> bool:
    return (isinstance(value, str) and bool(_BRANCH.fullmatch(value)) and ".." not in value and "//" not in value
            and not value.endswith((".lock", "/", ".")) and "/." not in value)


def load_config(path: Path) -> Config:
    """Read the panel's own config; a missing, oversized or hostile value falls back to its default."""
    try:
        raw = Path(path).read_bytes() if Path(path).stat().st_size <= MAX_CONFIG else b""
        data = json.loads(raw.decode("utf-8"))
    except (OSError, ValueError):
        data = {}
    if not isinstance(data, dict):
        data = {}
    interval = data.get("sync_interval_min")
    if isinstance(interval, bool) or not isinstance(interval, (int, float)) or not math.isfinite(interval) or not (
            1 <= interval <= MAX_INTERVAL_MIN):
        interval = DEFAULT_INTERVAL_MIN
    remote = data.get("remote")
    branch = data.get("branch")
    return Config(interval, remote if isinstance(remote, str) and _REMOTE.fullmatch(remote) else "origin",
                  branch if _good_branch(branch) else "")


def _run(cwd: Path, args: list[str], feed: str | None = None) -> tuple[int, str]:
    """One git command, argv list, no shell, no prompt; the exit code (``AUTH_FAILED`` on a refused login) and
    stdout. ``feed`` goes to stdin."""
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0", GIT_ASKPASS="", SSH_ASKPASS="", GCM_INTERACTIVE="never",
               GCM_BITBUCKET_VALIDATE_STORED_CREDENTIALS="false")
    env.setdefault("GIT_SSH_COMMAND", "ssh -o BatchMode=yes")
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if sys.platform == "win32" else 0
    try:
        done = subprocess.run(["git", *args], cwd=str(cwd), shell=False, input=feed if feed is not None else "",
                              capture_output=True, text=True, encoding="utf-8", errors="replace",
                              timeout=GIT_TIMEOUT_S, check=False, env=env, creationflags=flags)
    except (OSError, subprocess.TimeoutExpired):
        return 1, ""
    if done.returncode and _AUTH.search(done.stderr or ""):
        return AUTH_FAILED, ""
    return done.returncode, done.stdout.strip()


class Syncer:
    def __init__(self, vault: Path, config: Config):
        self.vault = Path(vault).resolve()
        self.config = config
        self._lock = threading.Lock()
        self._touched: set[Path] = set()
        self._stop = threading.Event()
        self._wake = threading.Event()
        self._manual_at = -MANUAL_GAP_S
        code, top = _run(self.vault, ["rev-parse", "--show-toplevel"])
        self.top = Path(top).resolve() if code == 0 and top else None
        self.state = "idle" if self.top else "local"
        self.notice = "" if self.top else NOTICES["local"]
        self.last_sync = ""
        self.failures = 0
        self.pending = 0
        self._tracking = ""

    def remote_url(self) -> str:
        return self._git("remote", "get-url", self.config.remote)[1] if self.top else ""

    def mark(self, path: Path) -> None:
        """Queue a file the panel wrote; the next cycle commits it."""
        path = Path(path).resolve()
        if self.top and (self.vault == path or self.vault in path.parents):
            with self._lock:
                self._touched.add(path)

    def next_delay(self) -> float:
        base = self.config.interval_min * 60
        if self.failures < BACKOFF_AFTER:
            return base
        return max(base, min(base * 2 ** (self.failures - BACKOFF_AFTER + 1), BACKOFF_CAP_MIN * 60))

    def status(self) -> dict:
        return {"state": self.state, "last_sync": self.last_sync, "pending": self.pending,
                "failures": self.failures, "next_in_s": self.next_delay(), "notice": self.notice}

    def cycle(self, manual: bool = False) -> dict:
        """One sync cycle; a manual one at most every ``MANUAL_GAP_S`` seconds and the only way out of a conflict."""
        with self._lock:
            if not self.top:
                return self.status()
            if manual:
                if time.monotonic() - self._manual_at < MANUAL_GAP_S:
                    return self.status()
                self._manual_at = time.monotonic()
            self._cycle(manual)
            self._count_pending()
            return self.status()

    def _git(self, *args: str) -> tuple[int, str]:
        return _run(self.top, list(args))

    def _set(self, state: str, notice: str = "") -> None:
        self.state, self.notice = state, NOTICES.get(notice, "")

    def _cycle(self, manual: bool) -> None:
        branch = self.config.branch
        if not branch:
            code, branch = self._git("symbolic-ref", "--quiet", "--short", "HEAD")
            if code or not _good_branch(branch):
                return self._set("error", "detached")
        if not self._commit_touched():
            return self._set("error", "commit")
        if self.state == "conflict" and not manual:
            return
        self._tracking = f"refs/remotes/{self.config.remote}/{branch}"
        code, _ = self._git("fetch", "--quiet", "--no-tags", self.config.remote,
                            f"+refs/heads/{branch}:{self._tracking}")
        if code == AUTH_FAILED:
            return self._set("auth", "auth")
        if code:
            self.failures += 1
            return self._set("offline")
        ahead = self._count("rev-list", "--count", f"{self._tracking}..HEAD")
        behind = self._count("rev-list", "--count", f"HEAD..{self._tracking}")
        if not ahead:
            if behind and self._git("merge", "--ff-only", "--quiet", self._tracking)[0]:
                return self._set("error", "blocked")
            return self._ok()
        if behind and self._git("-c", "rebase.autoStash=false", "rebase", "--quiet", self._tracking)[0]:
            if self._rebasing():
                self._git("rebase", "--abort")
                return self._set("conflict", "conflict")
            return self._set("error", "blocked")
        code, _ = self._git("push", "--quiet", "--porcelain", self.config.remote, f"HEAD:refs/heads/{branch}")
        if code == AUTH_FAILED:
            return self._set("auth", "auth")
        if code:
            self.failures += 1
            return self._set("offline")
        self._git("update-ref", self._tracking, "HEAD")
        return self._ok()

    def _ok(self) -> None:
        self.failures = 0
        self.last_sync = time.strftime("%Y-%m-%dT%H:%M:%S%z")
        self._set("ok")

    def _commit_touched(self) -> bool:
        touched, self._touched = sorted(self._touched), set()
        rels = [p.relative_to(self.top).as_posix() for p in touched
                if p.exists() or self._git("ls-files", "--", p.relative_to(self.top).as_posix())[1]]
        if not rels:
            return True
        self._git("add", "-A", "--", *rels)
        if self._git("diff", "--cached", "--quiet", "--", *rels)[0] == 0:
            return True
        word = "file" if len(rels) == 1 else "files"
        if self._git("commit", "--quiet", "-m", f"lite: {len(rels)} {word} from the panel", "--", *rels)[0]:
            self._touched.update(touched)
            return False
        return True

    def _count(self, *args: str) -> int:
        code, out = self._git(*args)
        return int(out) if code == 0 and out.isdigit() else 0

    def _rebasing(self) -> bool:
        return any((self.top / self._git("rev-parse", "--git-path", name)[1]).exists()
                   for name in ("rebase-merge", "rebase-apply"))

    def _count_pending(self) -> None:
        tracking = self._tracking
        has_ref = bool(tracking) and self._git("rev-parse", "--verify", "--quiet", tracking)[0] == 0
        span = [f"{tracking}..HEAD"] if has_ref else ["HEAD", "--not", f"--remotes={self.config.remote}"]
        code, out = self._git("log", "--name-only", "--format=", *span)
        files = {line for line in out.splitlines() if line} if code == 0 else set()
        files.update(p.relative_to(self.top).as_posix() for p in self._touched)
        self.pending = len(files)

    def start(self) -> threading.Thread:
        """The background loop: one cycle now, then one every ``next_delay`` seconds."""
        def loop() -> None:
            while not self._stop.is_set():
                self.cycle()
                self._wake.wait(self.next_delay())
                self._wake.clear()
        thread = threading.Thread(target=loop, name="lite-sync", daemon=True)
        thread.start()
        return thread

    def stop(self) -> None:
        self._stop.set()
        self._wake.set()
