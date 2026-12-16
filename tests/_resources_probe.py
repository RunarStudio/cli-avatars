"""Child process for ``test_resource_safety``: the Settings rows off a real Tk root. Exit 77 without a display.

    python tests/_resources_probe.py <repo root>
"""

import json
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, sys.argv[1])
try:
    import tkinter as tk

    root = tk.Tk()
except Exception:
    raise SystemExit(77)

from cli_avatars.app import resources_ui  # noqa: E402
from cli_avatars.runner import cli_runner  # noqa: E402


def check(name: str, ok: bool, detail: str = "") -> None:
    if not ok:
        print(f"FAIL {name} {detail}")
        raise SystemExit(1)
    print(f"ok {name}")


data = Path(tempfile.mkdtemp())
app = SimpleNamespace(config={"resources": {"max_clis": 3}}, _config_path=data / "config.json")
host = tk.Frame(root)
host.pack()
found = resources_ui.mount(app, host)
root.update()
check("rows show settings", found["max_clis"].get() == "3" and found["ram_limit_mb"].get().startswith("Auto")
      and found["idle_close_min"].get() == "10 min", str({k: v.get() for k, v in found.items()}))
found["max_clis"].set("1")
found["ram_limit_mb"].set("4 GB")
root.update()
saved = json.loads(app._config_path.read_text(encoding="utf-8"))
check("rows save", saved["resources"] == {"max_clis": 1, "ram_limit_mb": 4096}
      and app.config["resources"]["max_clis"] == 1, str(saved))
check("cap applies now", cli_runner.max_running() == 1, str(cli_runner.max_running()))
root.destroy()
