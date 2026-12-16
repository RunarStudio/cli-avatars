"""AUTOSTART.1: start with Windows, per user, opening minimized. No tkinter import.

The switch is one value under HKCU ``Run`` (no admin): the Settings box or the installer task writes it, off
deletes it. Off by default. The value starts the app with ``--tray``, which minimizes it to the taskbar once the
tray icon is up.
"""

from __future__ import annotations

import sys
from pathlib import Path

RUN_KEY = r"Software\Microsoft\Windows\CurrentVersion\Run"
NAME = "CLI Avatars"
FLAG = "--tray"
TRIES = 30
EVERY_MS = 100


def supported(platform: str | None = None) -> bool:
    return (platform or sys.platform) == "win32"


def _reg(reg):
    if reg is not None:
        return reg
    import winreg

    return winreg


def command() -> str:
    """The Run value: the installed exe, or this Python with ``overlay.py`` from source, then ``--tray``."""
    if getattr(sys, "frozen", False):
        return f'"{sys.executable}" {FLAG}'
    exe = Path(sys.executable)
    quiet = exe.with_name("pythonw.exe")
    return f'"{quiet if quiet.exists() else exe}" "{Path(__file__).resolve().parents[2] / "overlay.py"}" {FLAG}'


def enabled(reg=None, platform: str | None = None) -> bool:
    """Whether the Run value is there; always ``False`` off Windows."""
    if not supported(platform):
        return False
    reg = _reg(reg)
    try:
        with reg.OpenKey(reg.HKEY_CURRENT_USER, RUN_KEY, 0, reg.KEY_QUERY_VALUE) as key:
            reg.QueryValueEx(key, NAME)
    except OSError:
        return False
    return True


def set_enabled(on: bool, reg=None, platform: str | None = None) -> bool:
    """Write or delete the Run value; returns whether it is on now. A no-op off Windows."""
    if not supported(platform):
        return False
    reg = _reg(reg)
    try:
        with reg.CreateKeyEx(reg.HKEY_CURRENT_USER, RUN_KEY, 0, reg.KEY_SET_VALUE) as key:
            if on:
                reg.SetValueEx(key, NAME, 0, reg.REG_SZ, command())
            else:
                try:
                    reg.DeleteValue(key, NAME)
                except FileNotFoundError:
                    pass
    except OSError:
        pass
    return enabled(reg, platform)


def start_in_tray(app, minimize, tries: int = TRIES) -> None:
    """``--tray``: hide to the tray once its icon is up; after ``tries`` checks, minimize anyway (to the taskbar)."""
    if tries > 0 and not getattr(getattr(app, "_tray", None), "visible", False):
        app.root.after(EVERY_MS, lambda: start_in_tray(app, minimize, tries - 1))
        return
    minimize(app)
