"""Child process for ``test_memory_job``: the Log tab on a fixture vault shows the memory job row with Run now, and
Run now runs it off the Tk thread and lists its ``job.run`` line. Exit 77 without Tk.

    python tests/_log_panel_probe.py <repo root> <work folder>
"""

import sys
import time
from pathlib import Path

sys.path.insert(0, sys.argv[1])
try:
    import tkinter as tk

    root = tk.Tk()
except Exception:
    raise SystemExit(77)

from cli_avatars.app import log_panel  # noqa: E402
from vault import jobs, layout, memjob  # noqa: E402

vault = Path(sys.argv[2]) / "vault"
layout.create(vault)
clock = jobs.Clock(vault, pc="probe")
memjob.register(clock, {}, vault)
frame = tk.Frame(root)
frame.pack()
panel = log_panel.LogPanel(frame, vault, clock)
label, button = panel.labels["memory"].cget("text"), panel.buttons["memory"]
assert label == "Memory job · every 24h · not run yet", label
assert (button.cget("text"), str(button.cget("state"))) == ("Run now", "normal"), button.cget("text")
print("ok row")
button.invoke()
end = time.monotonic() + 10
while panel.running is not None and time.monotonic() < end:
    root.update()
    time.sleep(0.02)
text = panel.text.get("1.0", "end")
assert "job:memory · job.run · ok" in text, text
assert "last run 1m ago, ok · next in 23h" in panel.labels["memory"].cget("text"), panel.labels["memory"].cget("text")
print("ok run now")
other = jobs.Clock(vault, pc="laptop")
memjob.register(other, {}, vault)
away = log_panel.LogPanel(tk.Frame(root), vault, other)
assert (away.buttons["memory"].cget("text"), str(away.buttons["memory"].cget("state"))) == \
    ("Not the keeper PC", "disabled")
print("ok keeper")
root.destroy()
print("done")
