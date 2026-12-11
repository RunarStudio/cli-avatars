"""AUTOSTART.1 evidence: the Settings Display tab with "Start with Windows", ticked, under Xvfb.

The registry is a made-up in-memory one and Windows is pretended, so nothing real is written.

    xvfb-run -a python tools/shot_autostart.py <out-dir>

Writes ``autostart-settings.png`` (the Display tab rows around it, 2x).
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent
for _path in (_ROOT, _ROOT / "tests"):
    if str(_path) not in sys.path:
        sys.path.insert(0, str(_path))

_TMP = Path(tempfile.mkdtemp(prefix="autostart-"))
os.environ["CLI_AVATARS_DATA_DIR"] = str(_TMP)

import tkinter as tk  # noqa: E402
from types import SimpleNamespace  # noqa: E402

from PIL import Image, ImageGrab  # noqa: E402

from cli_avatars.app import config_screen, scroll_tab  # noqa: E402
from cli_avatars.desktop import autostart  # noqa: E402
from test_autostart import FakeReg  # noqa: E402

W, H = 560, 760


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    out.mkdir(parents=True, exist_ok=True)
    reg = FakeReg()
    enabled, set_enabled = autostart.enabled, autostart.set_enabled
    autostart.supported = lambda platform=None: True
    autostart.enabled = lambda reg_=None, platform=None: enabled(reg, "win32")
    autostart.set_enabled = lambda on, reg_=None, platform=None: set_enabled(on, reg, "win32")
    autostart.set_enabled(True)
    root = tk.Tk()
    root.geometry(f"{W}x{H}+0+0")
    root.configure(bg="#0d0d1a")
    noop = lambda *_a, **_k: None  # noqa: E731
    app = SimpleNamespace(root=root, config={}, _config_path=_TMP / "config.json", terrain=SimpleNamespace(_scan=noop))
    config_screen._build_config_ui(app, root)
    notebook = next(w for w in root.winfo_children() if w.winfo_class() == "TNotebook")
    notebook.select(1)
    for _ in range(10):
        root.update()
    label = next(w for w in _walk(root) if w.winfo_class() == "Label" and w.cget("text") == "Start with Windows")
    inner = label.master.master
    canvas = scroll_tab.canvas_of(inner)
    canvas.yview_moveto(max(0.0, (label.master.winfo_y() - 220) / max(1, inner.winfo_height())))
    for _ in range(10):
        root.update()
    row = label.master
    x, y = root.winfo_rootx(), row.winfo_rooty() - 120
    h = row.winfo_rooty() + row.winfo_height() + 10 - y
    shot = ImageGrab.grab(bbox=(x, y, x + W, y + h), xdisplay=os.environ.get("DISPLAY"))
    shot.resize((W * 2, h * 2), Image.NEAREST).save(out / "autostart-settings.png")
    print("on:", autostart.enabled(), reg.keys)
    root.destroy()


def _walk(widget):
    yield widget
    for child in widget.winfo_children():
        yield from _walk(child)


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(_TMP, ignore_errors=True)
