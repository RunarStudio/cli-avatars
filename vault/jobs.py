"""SECOND-BRAIN.1 phase 6: one clock for every periodic task. No Tk.

The app calls ``tick`` each minute (off the Tk thread) while it is open or in the tray. A job is due when it never ran
or its interval passed since its last run; a run sets ``last`` to now, so runs missed while the app was closed are
caught up once. One job at a time: a tick or ``run_now`` while a job runs does nothing. State per PC in
``.dungeon/jobs.<pc>.json``; each run is one ``job.run`` log line.
"""

from __future__ import annotations

import json
import os
import threading
import time
from pathlib import Path

from vault import layout
from vault import log as vlog


def state_path(root: Path | str, pc: str) -> Path:
    return Path(root) / layout.APP / f"jobs.{pc}.json"


def read_state(root: Path | str, pc: str) -> dict:
    """The job state; ``{}`` when there is none yet. Raises ``ValueError`` when it is unreadable."""
    try:
        text = state_path(root, pc).read_text(encoding="utf-8")
    except FileNotFoundError:
        return {}
    except OSError as error:
        raise ValueError("unreadable") from error
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("not an object")
    return data


class Clock:
    def __init__(self, root: Path | str, pc: str | None = None, now=time.time, keep_days: int = vlog.KEEP_DAYS):
        self.root, self.pc, self.now, self.keep_days = Path(root), pc or vlog.this_pc(), now, keep_days
        self.jobs: dict[str, tuple] = {}
        self._busy = threading.Lock()

    def add(self, name: str, every, run, allowed=lambda: True) -> None:
        """``every()`` gives seconds or ``None`` (off); ``run(now)`` returns numbers to keep and log;
        ``allowed()`` gates ``run_now``."""
        self.jobs[name] = (every, run, allowed)

    def state(self) -> dict:
        try:
            return read_state(self.root, self.pc)
        except ValueError:
            return {}

    def due(self, now: float) -> list[str]:
        state = self.state()
        out = []
        for name, (every, _run, _allowed) in self.jobs.items():
            seconds = every()
            last = state.get(name, {}).get("last") if isinstance(state.get(name), dict) else None
            if seconds is not None and (not isinstance(last, (int, float)) or now >= last + seconds):
                out.append(name)
        return out

    def tick(self) -> list[str]:
        """Run every due job, one after another; the names run. Nothing while a job runs or the vault is gone."""
        if not self.root.is_dir() or not self._busy.acquire(blocking=False):
            return []
        try:
            now = self.now()
            vlog.prune(self.root, self.keep_days, now)
            ran = self.due(now)
            for name in ran:
                self._run(name, self.now())
            return ran
        finally:
            self._busy.release()

    def run_now(self, name: str) -> bool:
        """Run one job now if it is allowed here and no job runs; ``True`` when it ran."""
        if name not in self.jobs or not self.root.is_dir() or not self.jobs[name][2]() or \
                not self._busy.acquire(blocking=False):
            return False
        try:
            self._run(name, self.now())
        finally:
            self._busy.release()
        return True

    def _run(self, name: str, now: float) -> None:
        every, run, _allowed = self.jobs[name]
        try:
            numbers, ok = dict(run(now) or {}), True
        except Exception:  # noqa: BLE001  # a failed job is a log line and a state flag, never a crash of the clock
            numbers, ok = {}, False
        state = self.state()
        state[name] = {"last": now, "ok": ok, "every": every(), **numbers}
        target = state_path(self.root, self.pc)
        try:
            target.parent.mkdir(parents=True, exist_ok=True)
            temp = target.with_name(target.name + ".tmp")
            temp.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")
            os.replace(temp, target)
        except OSError:
            pass
        vlog.write(self.root, f"job:{name}", "job.run", ok=ok, pc=self.pc, now=now, **numbers)
