"""GROK-SECOND evidence: Settings, Chat tab, "Grok in the Atelier" ticked with its read-only note, under Xvfb.

Temporary data folder and config (removed after); made-up vault path; nothing starts a CLI.

    xvfb-run -a python tools/shot_grok_second.py <out-dir>

Writes ``grok-second-settings.png`` (the Chat tab rows around it, 2x).
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

_TMP = Path(tempfile.mkdtemp(prefix="grok-second-"))
os.environ.update(CLI_AVATARS_DATA_DIR=str(_TMP), HOME=str(_TMP / "home"), USERPROFILE=str(_TMP / "home"))

import tkinter as tk  # noqa: E402
from types import SimpleNamespace  # noqa: E402

from PIL import Image, ImageGrab  # noqa: E402

from cli_avatars.app import config_screen, scroll_tab  # noqa: E402

W, H = 560, 760


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    out.mkdir(parents=True, exist_ok=True)
    root = tk.Tk()
    root.geometry(f"{W}x{H}+0+0")
    root.configure(bg="#0d0d1a")
    noop = lambda *_a, **_k: None  # noqa: E731
    config = {"vault": {"root": str(_TMP / "vault"), "grok": True}}
    app = SimpleNamespace(root=root, config=config, _config_path=_TMP / "config.json",
                          terrain=SimpleNamespace(_scan=noop))
    config_screen._build_config_ui(app, root)
    notebook = next(w for w in root.winfo_children() if w.winfo_class() == "TNotebook")
    notebook.select(next(t for t in notebook.tabs() if notebook.tab(t, "text").strip() == "Chat"))
    for _ in range(10):
        root.update()
    box = app._orch_settings["grok_box"]
    inner = box.master
    canvas = scroll_tab.canvas_of(inner)
    if canvas is not None:
        canvas.yview_moveto(max(0.0, (box.winfo_y() - 260) / max(1, inner.winfo_height())))
    for _ in range(10):
        root.update()
    note = app._orch_settings["grok_note"]
    x, y = root.winfo_rootx(), box.winfo_rooty() - 230
    h = note.winfo_rooty() + note.winfo_height() + 12 - y
    shot = ImageGrab.grab(bbox=(x, y, x + W, y + h), xdisplay=os.environ.get("DISPLAY"))
    shot.resize((W * 2, h * 2), Image.NEAREST).save(out / "grok-second-settings.png")
    print("grok on:", app._orch_settings["grok_var"].get())
    root.destroy()


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(_TMP, ignore_errors=True)
