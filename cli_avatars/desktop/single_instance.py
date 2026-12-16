"""One running Dungeon per user and data dir: a named mutex on Windows, ``flock`` elsewhere, plus ``app.lock``.

The kernel frees the mutex or lock when the holder exits, crashes or the PC reboots, so a stale ``app.lock``
never blocks a start: it only says which pid and event port to ask to raise its window. No tkinter import.
"""

from __future__ import annotations

import hashlib
import json
import os
import signal
import sys
import time
from pathlib import Path

LOCK_FILE = "app.lock"
ERROR_ALREADY_EXISTS = 183


class Held:
    """This process owns the data dir until ``release`` or exit."""

    def __init__(self, release) -> None:
        self._release = release

    def release(self) -> None:
        release, self._release = self._release, None
        if release is not None:
            release()


def mutex_name(directory: Path | str) -> str:
    """``Local\\`` (this logon session) plus a hash of the user and the resolved data dir."""
    user = os.environ.get("USERNAME") or os.environ.get("USER") or ""
    where = os.path.normcase(str(Path(directory).resolve()))
    return "Local\\cli-avatars-" + hashlib.sha256(f"{user}\0{where}".encode()).hexdigest()[:24]


def _create_mutex(name: str) -> tuple[int, bool]:
    import ctypes
    from ctypes import wintypes

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateMutexW.argtypes = [ctypes.c_void_p, wintypes.BOOL, wintypes.LPCWSTR]
    kernel.CreateMutexW.restype = wintypes.HANDLE
    handle = kernel.CreateMutexW(None, False, name)
    return int(handle or 0), ctypes.get_last_error() == ERROR_ALREADY_EXISTS


def _close_handle(handle: int) -> None:
    import ctypes

    ctypes.windll.kernel32.CloseHandle(handle)


def _record(port: int | None) -> bytes:
    return json.dumps({"pid": os.getpid(), "started": time.time(), "port": port}).encode("utf-8")


def acquire(directory: Path | str, port: int | None = None, record: bool = True) -> Held | None:
    """Take the data dir for this process, or ``None`` when a live copy holds it."""
    path = Path(directory) / LOCK_FILE
    path.parent.mkdir(parents=True, exist_ok=True)
    if sys.platform == "win32":
        handle, existed = _create_mutex(mutex_name(directory))
        if existed:
            _close_handle(handle)
            return None
        if record:
            path.write_bytes(_record(port))
        return Held(lambda: _close_handle(handle) if handle else None)
    import fcntl

    fd = os.open(path, os.O_RDWR | os.O_CREAT, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        os.close(fd)
        return None
    if record:
        os.ftruncate(fd, 0)
        os.pwrite(fd, _record(port), 0)
    return Held(lambda: os.close(fd))


def holder(directory: Path | str) -> dict:
    """What ``app.lock`` says (pid, started, port); ``{}`` when missing or garbled."""
    try:
        found = json.loads((Path(directory) / LOCK_FILE).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return found if isinstance(found, dict) else {}


def _wait_free(directory: Path | str, port: int | None, seconds: float) -> Held | None:
    deadline = time.monotonic() + seconds
    while True:
        held = acquire(directory, port)
        if held is not None or time.monotonic() >= deadline:
            return held
        time.sleep(0.1)


# A second launch used to grant the running copy the right to take the foreground.
# MVP leaves that off so raising the Dungeon does not cover the app in front.
_GRANT_FOREGROUND = False


def _allow_foreground(pid: object) -> None:
    if not _GRANT_FOREGROUND:
        return
    if sys.platform == "win32" and isinstance(pid, int) and pid > 0:
        import ctypes

        ctypes.windll.user32.AllowSetForegroundWindow(pid)


def _ask_raise(directory: Path | str, port: int | None, verb: str) -> dict | None:
    from emit_app import ask
    from events import default_port

    return ask(Path(directory), port or default_port(), verb)


def gate(directory: Path | str, *, restart_pid: int = 0, port: int | None = None, ask=None,
         grace: float = 5.0, log=None) -> Held | None:
    """At start: the lock for this copy, or ``None`` after the running copy was asked to raise its window.

    A restart (``restart_pid``) stops the old copy if it still holds the lock. A holder that does not answer
    may be quitting (Update relaunch): wait ``grace`` seconds for it, never start beside it.
    """
    from events import default_port

    port = default_port() if port is None else port
    held = acquire(directory, port)
    if held is not None:
        return held
    info = holder(directory)
    pid = info.get("pid")
    if restart_pid and pid == restart_pid:
        if log:
            log(f"pid {pid} did not quit for the restart; stopping it")
        try:
            os.kill(restart_pid, signal.SIGTERM)
        except OSError:
            pass
        return _wait_free(directory, port, grace)
    _allow_foreground(pid)
    reply = (ask or (lambda p, verb: _ask_raise(directory, p, verb)))(info.get("port"), "raise")
    if reply is not None:
        if log:
            log(f"a Dungeon already runs for this data dir (pid {pid}); raised it, pid {os.getpid()} quits")
        return None
    held = _wait_free(directory, port, grace)
    if held is None and log:
        log(f"a Dungeon already runs for this data dir (pid {pid}) and did not answer; pid {os.getpid()} quits")
    return held
