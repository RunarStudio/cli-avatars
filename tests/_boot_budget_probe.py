"""Child process for ``test_boot_budget``: ``start_bootcheck`` on a real Tk root with one check that hangs.

    python tests/_boot_budget_probe.py <repo root> <work root>

Prints ``ok <check>`` per check; a failed check exits 1; 77 without Tk. History goes to the work folder.
"""

import sys
import time
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, sys.argv[1])
try:
    import tkinter as tk

    root = tk.Tk()
except Exception:
    raise SystemExit(77)

from cli_avatars.app import bootcheck as boot  # noqa: E402
from cli_avatars.bootcheck import Check  # noqa: E402


def check(name: str, ok: bool, detail: object = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


boot.app_data_dir = lambda: Path(sys.argv[2])
boot.build_checks = lambda *_a: [Check("hang", lambda: (time.sleep(30), ("ok", "late"))[1])]
boot._start_card = lambda _app: None
status = tk.Frame(root)
status.pack(side="bottom", fill="x")
app = SimpleNamespace(root=root, desktop=SimpleNamespace(bootcheck=True), _status_parent=status)
began = time.perf_counter()
boot.start_bootcheck(app)
check("start_returns_at_once", time.perf_counter() - began < 0.5, time.perf_counter() - began)
frames, end = [0], time.perf_counter() + 9.0


def tick():
    frames[0] += 1
    if getattr(app, "_bootcheck_report", None) is not None or time.perf_counter() > end:
        root.quit()
        return
    root.after(20, tick)


root.after(0, tick)
root.mainloop()
waited = time.perf_counter() - began
report = getattr(app, "_bootcheck_report", None)
check("report_came_back", report is not None)
check("hang_is_timeout", [c.status for c in report.checks if c.name == "hang"] == ["timeout"], report.checks)
check("at_the_5_s_cap", 4.8 <= waited < 7.0, waited)
check("window_kept_drawing", frames[0] >= 100, frames[0])
check("status_line_set", "Boot check" in app._bootcheck_label.cget("text"), app._bootcheck_label.cget("text"))
root.destroy()
