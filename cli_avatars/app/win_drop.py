"""CHAT-ATTACH.4: files dropped from Explorer on a Tk window, with ctypes only (DragAcceptFiles, WM_DROPFILES).

``install(widget, handler)`` marks the widget's top-level window as a drop target and subclasses its window
procedure; on ``WM_DROPFILES`` it reads the paths and the drop point (screen pixels), hands them to the handlers
in order until one takes them (returns ``True``) and always calls ``DragFinish``. Every other message goes to the old
procedure. Off Windows ``install`` does nothing and returns ``None``. The message handling (``Target.proc``) is
tested with a fake API; no tkinter here.
"""

from __future__ import annotations

import ctypes
import sys

WM_DROPFILES = 0x0233
GWLP_WNDPROC = -4
QUERY_COUNT = 0xFFFFFFFF
_targets: dict[int, "Target"] = {}


class Target:
    """One subclassed window: ``handlers`` get ``(paths, x, y)``; ``api`` is the Win32 calls (a fake in tests)."""

    def __init__(self, api, hwnd: int, old) -> None:
        self.api, self.hwnd, self.old = api, hwnd, old
        self.handlers: list = []
        self.proc_ref = None

    def proc(self, hwnd, msg, wparam, lparam):
        if msg != WM_DROPFILES:
            return self.api.CallWindowProcW(self.old, hwnd, msg, wparam, lparam)
        try:
            paths, x, y = self._read(wparam)
            for handler in list(self.handlers):
                try:
                    if handler(paths, x, y):
                        break
                except Exception:  # noqa: BLE001  # a broken handler must not take the window down
                    continue
        finally:
            self.api.DragFinish(wparam)
        return 0

    def _read(self, hdrop) -> tuple[list[str], int, int]:
        count = self.api.DragQueryFileW(hdrop, QUERY_COUNT, None, 0)
        paths = []
        for n in range(min(int(count), 64)):
            size = self.api.DragQueryFileW(hdrop, n, None, 0) + 1
            buf = ctypes.create_unicode_buffer(size)
            self.api.DragQueryFileW(hdrop, n, buf, size)
            paths.append(buf.value)
        point = _Point()
        self.api.DragQueryPoint(hdrop, point)
        self.api.ClientToScreen(self.hwnd, point)
        return paths, point.x, point.y


class _Point(ctypes.Structure):
    _fields_ = [("x", ctypes.c_long), ("y", ctypes.c_long)]


def available() -> bool:
    return sys.platform == "win32"


def install(widget, handler) -> Target | None:
    """Drop files on ``widget``'s top-level window: ``handler(paths, x, y)``; ``None`` off Windows or on failure."""
    if not available():
        return None
    try:
        hwnd = int(widget.winfo_toplevel().wm_frame(), 16)
    except (ValueError, AttributeError, RuntimeError):
        return None
    target = _targets.get(hwnd)
    if target is None:
        target = _subclass(hwnd)
        if target is None:
            return None
        _targets[hwnd] = target
    target.handlers.append(handler)
    return target


def _subclass(hwnd: int) -> Target | None:
    from ctypes import wintypes

    api = _Api()
    proto = ctypes.WINFUNCTYPE(ctypes.c_ssize_t, wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM)
    target = Target(api, hwnd, None)
    target.proc_ref = proto(lambda h, m, w, p: target.proc(h, m, w, p))
    old = api.SetWindowLongPtrW(hwnd, GWLP_WNDPROC, ctypes.cast(target.proc_ref, ctypes.c_void_p).value)
    if not old:
        return None
    target.old = old
    api.DragAcceptFiles(hwnd, True)
    return target


class _Api:
    """The real Win32 calls, typed for 64-bit handles."""

    def __init__(self) -> None:
        from ctypes import wintypes

        user32, shell32 = ctypes.WinDLL("user32"), ctypes.WinDLL("shell32")
        ptr = ctypes.c_ssize_t
        self.SetWindowLongPtrW = getattr(user32, "SetWindowLongPtrW", None) or user32.SetWindowLongW
        self.SetWindowLongPtrW.argtypes = [wintypes.HWND, ctypes.c_int, ptr]
        self.SetWindowLongPtrW.restype = ptr
        self.CallWindowProcW = user32.CallWindowProcW
        self.CallWindowProcW.argtypes = [ptr, wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
        self.CallWindowProcW.restype = ptr
        self.ClientToScreen = user32.ClientToScreen
        self.ClientToScreen.argtypes = [wintypes.HWND, ctypes.POINTER(_Point)]
        self.DragAcceptFiles = shell32.DragAcceptFiles
        self.DragAcceptFiles.argtypes = [wintypes.HWND, wintypes.BOOL]
        self.DragQueryFileW = shell32.DragQueryFileW
        self.DragQueryFileW.argtypes = [wintypes.WPARAM, wintypes.UINT, ctypes.c_wchar_p, wintypes.UINT]
        self.DragQueryFileW.restype = wintypes.UINT
        self.DragQueryPoint = shell32.DragQueryPoint
        self.DragQueryPoint.argtypes = [wintypes.WPARAM, ctypes.POINTER(_Point)]
        self.DragFinish = shell32.DragFinish
        self.DragFinish.argtypes = [wintypes.WPARAM]
