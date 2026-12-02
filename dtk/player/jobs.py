"""Job runner for `dtk process`: one song at a time in a child process, its stage read from the log lines."""
from __future__ import annotations

import os
import queue
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]  # the folder that holds the dtk package
STAGES = ("separate", "transcribe", "beats", "score", "lyrics")
STAGE_LINE = re.compile(r"(\w+): (?:cached|[\d.]+ s)")


def process_cmd(mp3: Path, library: Path) -> list[str]:
    """`python -m dtk process <mp3> --library <library>` with this interpreter."""
    return [sys.executable, "-m", "dtk", "process", str(mp3), "--library", str(library)]


class Jobs:
    """Queued `dtk process` runs keyed by the song's sha256; `list()` gives their state for the page."""

    def __init__(self, library, cmd=process_cmd):
        self.library, self.cmd = Path(library), cmd
        self.jobs: dict[str, dict] = {}
        self.lock = threading.Lock()
        self.queue: queue.Queue = queue.Queue()
        self.proc: subprocess.Popen | None = None
        threading.Thread(target=self._worker, daemon=True).start()

    def add(self, song_id: str, mp3: Path, name: str) -> dict:
        """Queues the file unless the same song is already queued or running; returns its job."""
        with self.lock:
            if self._busy(song_id):
                return dict(self.jobs[song_id], done=list(self.jobs[song_id]["done"]))
            job = {"id": song_id, "name": name, "state": "queued", "stage": None, "done": [], "error": None,
                   "added": time.time(), "seconds": 0.0}
            self.jobs[song_id] = job
            self.queue.put((song_id, Path(mp3)))
            return dict(job)

    def list(self) -> list[dict]:
        """Jobs not finished yet or failed, oldest first, with their running time so far."""
        with self.lock:
            out = [dict(j, done=list(j["done"])) for j in self.jobs.values() if j["state"] != "done"]
        for j in out:
            if j["state"] == "running":
                j["seconds"] = round(time.time() - j.pop("started"), 1)
            j.pop("started", None)
        return sorted(out, key=lambda j: j["added"])

    def busy(self, song_id: str) -> bool:
        with self.lock:
            return self._busy(song_id)

    def forget(self, song_id: str) -> None:
        """Drops a finished or failed job."""
        with self.lock:
            if not self._busy(song_id):
                self.jobs.pop(song_id, None)

    def _busy(self, song_id: str) -> bool:
        return song_id in self.jobs and self.jobs[song_id]["state"] in ("queued", "running")

    def close(self) -> None:
        """Stops the running child, if any."""
        if self.proc and self.proc.poll() is None:
            self.proc.kill()

    def _lines(self, song_id: str, out):
        """Yields the child's non-empty log lines, marking each stage line's stage done."""
        for line in out:
            line = line.strip()
            if not line:
                continue
            m = STAGE_LINE.fullmatch(line)
            if m and m[1] in STAGES:
                with self.lock:
                    job = self.jobs[song_id]
                    job["done"].append(m[1])
                    left = [s for s in STAGES if s not in job["done"]]
                    job["stage"] = left[0] if left else None
            yield line

    def _set(self, song_id: str, **kw) -> None:
        with self.lock:
            self.jobs[song_id].update(kw)

    def _worker(self) -> None:
        while True:
            song_id, mp3 = self.queue.get()
            t0 = time.time()
            self._set(song_id, state="running", stage=STAGES[0], started=t0)
            try:
                self.proc = subprocess.Popen(self.cmd(mp3, self.library), cwd=ROOT, stdout=subprocess.PIPE,
                                             stderr=subprocess.STDOUT, encoding="utf-8", errors="replace",
                                             env={**os.environ, "PYTHONUNBUFFERED": "1", "PYTHONIOENCODING": "utf-8"})
                with self.proc.stdout:
                    lines = list(self._lines(song_id, self.proc.stdout))
                tail = lines[-20:]
                rc = self.proc.wait()
            except OSError as e:
                rc, tail = -1, [str(e)]
            error = None if rc == 0 else (next((l for l in reversed(tail) if "Error" in l), None) or (tail[-1] if tail else f"exit {rc}"))
            with self.lock:
                self.jobs[song_id].update(state="error" if error else "done", stage=None, error=error,
                                          seconds=round(time.time() - t0, 1))
                self.jobs[song_id].pop("started", None)
            if mp3.is_dir():  # a library song brought up to date, not an upload
                continue
            mp3.unlink(missing_ok=True)
            try:
                mp3.parent.rmdir()
            except OSError:
                pass
