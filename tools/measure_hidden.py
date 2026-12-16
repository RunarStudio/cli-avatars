"""Hidden idle run: RAM, disk writes and vault note reads of the app hidden as the tray hides it.

Linux only (reads ``/proc``). Everything lives in a temp folder: home, data dir, config, a made-up vault and
Claude transcripts; the event port is a free one. The child withdraws the Dungeon 3 s after start, as Minimize does
with a tray icon (Xvfb has no tray); ``--visible`` leaves it shown. Prints one JSON line.

    xvfb-run -a python tools/measure_hidden.py --seconds 60 --sessions 8 --vault busy
"""

from __future__ import annotations

import argparse
import json
import os
import socket
import subprocess  # noqa: TID251  # fixed argv, shell false: starts this repo's own app in a temp sandbox
import sys
import tempfile
import threading
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def seed_sessions(home: Path, count: int) -> None:
    """``count`` idle Claude transcripts in made-up project folders, fresh enough to show."""
    for i in range(count):
        cwd = home / "work" / f"keep-{i}"
        cwd.mkdir(parents=True, exist_ok=True)
        folder = home / ".claude" / "projects" / str(cwd).replace("/", "-")
        folder.mkdir(parents=True, exist_ok=True)
        rows = [
            {"type": "user", "cwd": str(cwd), "message": {"role": "user", "content": "Light the west torches"}},
            {"type": "result", "subtype": "success", "is_error": False, "cwd": str(cwd)},
        ]
        (folder / f"{uuid.UUID(int=i + 1)}.jsonl").write_text("\n".join(json.dumps(r) for r in rows) + "\n")


def _proc_io(pid: int) -> dict[str, int]:
    try:
        return {k: int(v) for k, v in (line.split(": ") for line in Path(f"/proc/{pid}/io").read_text().splitlines())}
    except (OSError, ValueError):
        return {}


def _rss(pid: int) -> int:
    try:
        for line in Path(f"/proc/{pid}/status").read_text().splitlines():
            if line.startswith("VmRSS:"):
                return int(line.split()[1]) * 1024
    except OSError:
        pass
    return 0


def _file_bytes(top: Path) -> int:
    total = 0
    for path in top.rglob("*"):
        try:
            if path.is_file() and ".git" not in path.parts:
                total += path.stat().st_size
        except OSError:
            pass
    return total


def child(config: str, hide_after_ms: int, report: str) -> None:
    """The app itself, hidden like Minimize to tray; counts vault note opens into ``report``."""
    sys.path.insert(0, str(ROOT))
    sys.argv = [str(ROOT / "overlay.py")]
    counts = {"notes": 0}

    def audit(event, args):
        if event == "open" and isinstance(args[0], str) and args[0].endswith(".md"):
            counts["notes"] += 1

    sys.addaudithook(audit)
    import cli_avatars.paths as paths
    from cli_avatars.app import main as app_main
    from cli_avatars.app import shell

    paths.CONFIG_PATH = shell.CONFIG_PATH = Path(config)
    run = shell.OverlayApp.run

    def hidden_run(self):
        if hide_after_ms > 0:
            self.root.after(hide_after_ms, self.root.withdraw)
        run(self)

    shell.OverlayApp.run = hidden_run

    def dump():
        while True:
            time.sleep(1.0)
            Path(report).write_text(json.dumps(counts))

    threading.Thread(target=dump, daemon=True).start()
    app_main.main([])


def measure(seconds: float, sessions: int, warmup: float, vault: str, visible: bool = False) -> dict:
    with tempfile.TemporaryDirectory(prefix="cli-avatars-hidden-") as tmp:
        top = Path(tmp)
        home = top / "home"
        home.mkdir()
        seed_sessions(home, sessions)
        config = {}
        if vault:
            sys.path.insert(0, str(ROOT / "tools"))
            import make_vault

            make_vault.make(top / "vault", vault, 7)
            config["vault"] = {"root": str(top / "vault")}
        (top / "config.json").write_text(json.dumps(config))
        report = top / "report.json"
        env = dict(os.environ, HOME=str(home), CLI_AVATARS_DATA_DIR=str(top / "data"),
                   CLI_AVATARS_PORT=str(_free_port()), GROK_HOME=str(home / ".grok"),
                   XDG_CONFIG_HOME=str(home / ".config"), XDG_DATA_HOME=str(home / ".local" / "share"))
        argv = [sys.executable, str(Path(__file__).resolve()), "--child", str(top / "config.json"), str(report)]
        argv += ["--visible"] if visible else []
        proc = subprocess.Popen(argv, cwd=str(ROOT), env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            time.sleep(warmup)
            io0, bytes0 = _proc_io(proc.pid), _file_bytes(top)
            notes0 = json.loads(report.read_text())["notes"] if report.exists() else 0
            t0, peak = time.monotonic(), 0
            while time.monotonic() - t0 < seconds:
                peak = max(peak, _rss(proc.pid))
                time.sleep(1.0)
            io1, span = _proc_io(proc.pid), time.monotonic() - t0
            notes1 = json.loads(report.read_text())["notes"] if report.exists() else 0
            grew = _file_bytes(top) - bytes0
            alive = proc.poll() is None
        finally:
            proc.terminate()
            try:
                proc.wait(10)
            except subprocess.TimeoutExpired:
                proc.kill()
        return {
            "alive": alive,
            "rss_peak_mb": round(peak / 2**20, 1),
            "write_syscall_kb_s": round((io1.get("wchar", 0) - io0.get("wchar", 0)) / 1024 / span, 1),
            "read_syscall_kb_s": round((io1.get("rchar", 0) - io0.get("rchar", 0)) / 1024 / span, 1),
            "files_grew_kb_s": round(grew / 1024 / span, 2),
            "note_opens_s": round((notes1 - notes0) / span, 1),
        }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seconds", type=float, default=60.0)
    parser.add_argument("--sessions", type=int, default=8)
    parser.add_argument("--warmup", type=float, default=20.0)
    parser.add_argument("--vault", choices=("", "small", "busy"), default="busy")
    parser.add_argument("--visible", action="store_true", help="leave the Dungeon shown")
    parser.add_argument("--child", nargs=2, help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    if args.child:
        child(args.child[0], 0 if args.visible else 3000, args.child[1])
        return 0
    print(json.dumps(measure(args.seconds, args.sessions, args.warmup, args.vault, args.visible)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
