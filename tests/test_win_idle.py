"""T2557: Windows taskbar blink. The overlay owner, and overlay mapping while the Dungeon is minimized.

Win32 calls and Tk windows are fakes: no tkinter in-process, no real Windows.
"""

import sys
import unittest
from contextlib import ExitStack
from types import ModuleType, SimpleNamespace
from unittest import mock

from cli_avatars.app import overlays
from cli_avatars.desktop import chrome

INNER, FRAME = 101, 900


class _Fn:
    """A ctypes function stand-in: takes argtypes/restype, records calls."""

    def __init__(self, result=0):
        self.calls, self.result = [], result

    def __call__(self, *args):
        self.calls.append(args)
        return self.result(*args) if callable(self.result) else self.result


def _fake_ctypes(visible=True):
    user = SimpleNamespace(
        SetWindowLongPtrW=_Fn(),
        GetWindowLongPtrW=_Fn(0),
        GetAncestor=_Fn(lambda hwnd, _flag: FRAME if hwnd == INNER else hwnd),
        IsWindowVisible=_Fn(lambda hwnd: int(visible)),
    )
    fake = ModuleType("ctypes")
    fake.WinDLL = lambda *_a, **_k: user
    fake.windll = SimpleNamespace(user32=user)
    for name in ("c_void_p", "c_int", "c_uint", "c_ssize_t", "c_long", "c_bool"):
        setattr(fake, name, object())
    return fake, user


def _windows(fake_ctypes):
    win = SimpleNamespace(platform="win32")
    stack = ExitStack()
    stack.enter_context(mock.patch.object(chrome, "sys", win))
    stack.enter_context(mock.patch.object(overlays, "sys", win, create=True))
    stack.enter_context(mock.patch.dict(sys.modules, {"ctypes": fake_ctypes, "tkinter": _fake_tk()}))
    return stack


def _fake_tk():
    fake = ModuleType("tkinter")
    fake.TclError = type("TclError", (Exception,), {})
    return fake


class _Window:
    """A Tk Toplevel the owner hides: a deiconify never sticks while ``owner_hides``."""

    def __init__(self, state="normal", owner_hides=False):
        self._state, self.owner_hides = state, owner_hides
        self.deiconified = self.withdrawn = 0

    def __str__(self):
        return ".overlay0"

    def winfo_id(self):
        return INNER

    def state(self):
        return self._state

    def deiconify(self):
        self.deiconified += 1
        self._state = "withdrawn" if self.owner_hides else "normal"

    def withdraw(self):
        self.withdrawn += 1
        self._state = "withdrawn"

    def title(self, *_a):
        return ""


def _board(window, root_state="iconic"):
    app = SimpleNamespace(root=SimpleNamespace(state=lambda: root_state), desktop_escape=True)
    board = overlays.OverlayBoard(app)
    board.legacy = False
    monitor = SimpleNamespace(id="m1", rect=(0, 0, 800, 600))
    board._root_slot = overlays._Slot(monitor, window, canvas=None)
    return board


class DetachOverlayTests(unittest.TestCase):
    def test_owner_is_cleared_on_the_top_level_frame_not_the_tk_child(self):
        fake, user = _fake_ctypes()
        with _windows(fake):
            chrome.detach_overlay(_Window())
        self.assertEqual(user.SetWindowLongPtrW.calls, [(FRAME, -8, 0)])

    def test_off_windows_nothing_is_called(self):
        fake, user = _fake_ctypes()
        linux = SimpleNamespace(platform="linux")
        with mock.patch.dict(sys.modules, {"ctypes": fake}), mock.patch.object(chrome, "sys", linux):
            chrome.detach_overlay(_Window())
        self.assertEqual(user.SetWindowLongPtrW.calls, [])


class MinimizedOverlayTests(unittest.TestCase):
    def test_a_hidden_overlay_is_not_reshown_every_tick_while_the_dungeon_is_minimized(self):
        window = _Window(state="withdrawn", owner_hides=True)
        board = _board(window)
        fake, _user = _fake_ctypes(visible=False)
        with _windows(fake):
            for _ in range(40):
                board.show([(10, 10, 40, 40)])
        self.assertLessEqual(window.deiconified, 1)

    def test_a_visible_frame_is_not_deiconified_when_tk_says_withdrawn(self):
        window = _Window(state="withdrawn")
        board = _board(window, root_state="normal")
        fake, _user = _fake_ctypes(visible=True)
        with _windows(fake):
            board.show([(10, 10, 40, 40)])
        self.assertEqual(window.deiconified, 0)

    def test_after_restore_the_overlay_is_shown_again(self):
        window = _Window(state="withdrawn", owner_hides=True)
        board = _board(window)
        fake, _user = _fake_ctypes(visible=False)
        with _windows(fake):
            for _ in range(5):
                board.show([(10, 10, 40, 40)])
            window.owner_hides = False
            board.root = board.app.root = SimpleNamespace(state=lambda: "normal")
            board.show([(10, 10, 40, 40)])
        self.assertEqual(window.deiconified, 2)
        self.assertEqual(window.state(), "normal")

    def test_linux_maps_on_tk_state_as_before(self):
        window = _Window(state="withdrawn", owner_hides=True)
        board = _board(window)
        with mock.patch.dict(sys.modules, {"tkinter": _fake_tk()}):
            for _ in range(3):
                board.show([(10, 10, 40, 40)])
            window.owner_hides = False
            board.show([(10, 10, 40, 40)])
            board.show([(10, 10, 40, 40)])
            board.show([])
        self.assertEqual(window.deiconified, 4)
        self.assertEqual(window.withdrawn, 1)


if __name__ == "__main__":
    unittest.main()
