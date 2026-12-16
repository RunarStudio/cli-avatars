"""RESOURCE-SAFETY evidence under Xvfb, made-up data only: the close picker, the Settings rows, the tray badge.

    xvfb-run -a python tools/shot_resource_safety.py <out-dir>

Writes ``close-picker.png``, ``settings-resources.png`` and ``tray-badges.png`` (2x). Nothing is started: the
room chat's tools are a stand-in that reports two running CLIs.
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
import types
from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent
if str(_ROOT) not in sys.path:
    sys.path.insert(0, str(_ROOT))

_TMP = Path(tempfile.mkdtemp(prefix="resource-safety-"))
os.environ["CLI_AVATARS_DATA_DIR"] = str(_TMP)

import tkinter as tk  # noqa: E402
from types import SimpleNamespace  # noqa: E402

from PIL import Image, ImageGrab  # noqa: E402

_rows = [SimpleNamespace(queued=False), SimpleNamespace(queued=False), SimpleNamespace(queued=True)]
_fake = types.ModuleType("chat_window")
_fake.room_tools = lambda: SimpleNamespace(runs=lambda: _rows, set_cap=lambda _n: None)
sys.modules["chat_window"] = _fake

from cli_avatars.app import close_choice, config_screen, scroll_tab  # noqa: E402
from cli_avatars.app.dungeon_window import DungeonWindow  # noqa: E402
from cli_avatars.desktop.tray import badge  # noqa: E402


def _grab(root, x, y, w, h):
    shot = ImageGrab.grab(bbox=(x, y, x + w, y + h), xdisplay=os.environ.get("DISPLAY"))
    return shot.resize((w * 2, h * 2), Image.NEAREST)


def _walk(widget):
    yield widget
    for child in widget.winfo_children():
        yield from _walk(child)


def picker(out: Path) -> None:
    root = tk.Tk()
    noop = lambda *_a, **_k: None  # noqa: E731
    app = SimpleNamespace(root=root, config={}, _config_path=_TMP / "config.json", _quit=noop, desktop_escape=True,
                          _toggle_rooms=noop, _toggle_chat=noop, _create_hud_win=noop, _rooms_shown=True,
                          _chat_shown=False, _tray=SimpleNamespace(visible=True, notify=noop))
    app.dungeon = DungeonWindow(app)
    app.dungeon.build(offscreen=True)
    root.geometry("800x520+0+0")
    root.deiconify()
    for _ in range(10):
        root.update()
    close_choice.request_close(app)
    for _ in range(10):
        root.update()
    panel = close_choice.picker(app)
    x, y = panel.winfo_rootx() - 16, panel.winfo_rooty() - 16
    _grab(root, x, y, panel.winfo_width() + 32, panel.winfo_height() + 32).save(out / "close-picker.png")
    root.destroy()


def settings(out: Path) -> None:
    w, h = 560, 760
    root = tk.Tk()
    root.geometry(f"{w}x{h}+0+0")
    root.configure(bg="#0d0d1a")
    noop = lambda *_a, **_k: None  # noqa: E731
    app = SimpleNamespace(root=root, config={"resources": {"max_clis": 2}}, _config_path=_TMP / "config.json",
                          terrain=SimpleNamespace(_scan=noop))
    config_screen._build_config_ui(app, root)
    notebook = next(wd for wd in root.winfo_children() if wd.winfo_class() == "TNotebook")
    notebook.select(1)
    for _ in range(10):
        root.update()
    label = next(wd for wd in _walk(root) if wd.winfo_class() == "Label" and wd.cget("text") == "CLIs at once")
    inner = label.master.master
    scroll_tab.canvas_of(inner).yview_moveto(max(0.0, (label.master.winfo_y() - 200) / max(1, inner.winfo_height())))
    for _ in range(10):
        root.update()
    row = label.master
    y = row.winfo_rooty() - 60
    _grab(root, root.winfo_rootx(), y, w, 200).save(out / "settings-resources.png")
    root.destroy()


def tray(out: Path) -> None:
    base = Image.open(_ROOT / "Caine_Icon.png").convert("RGBA").resize((32, 32), Image.NEAREST)
    strip = Image.new("RGBA", (4 * 40 + 8, 48), (32, 34, 44, 255))
    for i, count in enumerate((0, 1, 2, 3)):
        strip.paste(badge(base, count), (8 + i * 40, 8), badge(base, count))
    strip.resize((strip.width * 4, strip.height * 4), Image.NEAREST).save(out / "tray-badges.png")


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    out.mkdir(parents=True, exist_ok=True)
    picker(out)
    settings(out)
    tray(out)


if __name__ == "__main__":
    try:
        main()
    finally:
        shutil.rmtree(_TMP, ignore_errors=True)
