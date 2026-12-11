"""Child process for ``test_para_rituals``: the PARA tab on a fixture vault shows a row per ritual with Run now, the
Inbox with a File button per item, projects and areas with goal and next step, and the Obsidian kit button. Exit 77
without Tk.

    python tests/_para_panel_probe.py <repo root> <work folder>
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

from cli_avatars.app import para_panel  # noqa: E402
from vault import jobs, layout, rituals  # noqa: E402

vault = Path(sys.argv[2]) / "vault"
layout.create(vault)
(vault / "1-Projects/garden").mkdir(parents=True)
(vault / "1-Projects/garden/CONTEXT.md").write_text("---\ngoal: a tidy garden\nnext: buy a rake\n---\n",
                                                    encoding="utf-8")
(vault / "0-Inbox/inbox.md").write_text("# Inbox\n\n- Fix the bike light\n", encoding="utf-8")
clock = jobs.Clock(vault, pc="probe")
rituals.register(clock, {}, vault)
frame = tk.Frame(root)
frame.pack()
panel = para_panel.ParaPanel(frame, vault, clock)
assert panel.labels["morning"].cget("text") == "Morning report · every 24h · not run yet", \
    panel.labels["morning"].cget("text")
assert set(panel.labels) == {"morning", "weekly", "archive"}, panel.labels
print("ok rituals")
text = panel.text.get("1.0", "end")
assert "garden · goal: a tidy garden · next: buy a rake" in text, text
assert "Fix the bike light" in text, text
print("ok views")
panel.buttons["morning"].invoke()
end = time.monotonic() + 10
while panel.running is not None and time.monotonic() < end:
    root.update()
    time.sleep(0.02)
assert any(p.name.endswith(".morning.md") for p in (vault / "Journal").iterdir())
print("ok run now")
panel.file(0, "1-Projects/garden")
assert (vault / "1-Projects/garden/tasks/fix-the-bike-light.md").is_file()
assert "Inbox is empty" in panel.text.get("1.0", "end")
print("ok file")
panel.kit_button.invoke()
assert (vault / ".obsidian/snippets/cli-avatars.css").is_file()
print("ok kit")
root.destroy()
print("done")
