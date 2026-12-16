"""MVP increment 1: desktop escape stays off, and the window does not cover other apps.

No display for the flag, overlay, door, and close checks. The toolbar check skips without Tk.
"""

import sys
import unittest
from types import SimpleNamespace
from unittest import mock

from cli_avatars.app import close_choice, overlays
from cli_avatars.app.dungeon_geom import dungeon_prefs
from cli_avatars.app.dungeon_panes import escape_controls
from cli_avatars.app.dungeon_window import DungeonWindow
from cli_avatars.desktop import single_instance
from cli_avatars.desktop.settings import desktop_settings, resolve_desktop_escape
from cli_avatars.desktop.tray import _setup_tray


class FlagTests(unittest.TestCase):
    def test_desktop_escape_defaults_false_even_when_the_platform_can_host_it(self):
        self.assertFalse(desktop_settings({}).escape)
        self.assertFalse(desktop_settings({"desktop": {}}).escape)
        self.assertFalse(desktop_settings({"desktop": {"escape": "yes"}}).escape)
        self.assertFalse(desktop_settings({"desktop": {"escape": 1}}).escape)
        self.assertTrue(desktop_settings({"desktop": {"escape": True}}).escape)
        self.assertFalse(resolve_desktop_escape({}, available=True))
        self.assertTrue(resolve_desktop_escape({"desktop": {"escape": True}}, available=True))
        self.assertFalse(resolve_desktop_escape({"desktop": {"escape": True}}, available=False))

    def test_shell_uses_the_flag_instead_of_the_platform_alone(self):
        from pathlib import Path

        text = Path("cli_avatars/app/shell.py").read_text(encoding="utf-8")
        self.assertIn("resolve_desktop_escape(self.config)", text)
        self.assertNotIn("self.desktop_escape = desktop_escape_available()", text)


class DoorTests(unittest.TestCase):
    def test_door_defaults_closed_while_escape_is_off(self):
        self.assertEqual(dungeon_prefs({}).door, "closed")
        self.assertEqual(dungeon_prefs({"desktop": {"escape": False}}).door, "closed")
        self.assertEqual(dungeon_prefs({"dungeon": {"door": "open"}}).door, "open")
        self.assertEqual(dungeon_prefs({"desktop": {"escape": True}}).door, "open")

    def test_door_and_call_home_are_hidden_when_escape_is_off(self):
        self.assertFalse(escape_controls(SimpleNamespace(desktop_escape=False, config={})))
        self.assertTrue(escape_controls(SimpleNamespace(desktop_escape=True)))


class OverlayTests(unittest.TestCase):
    def test_sync_creates_no_overlay_window_when_escape_is_off(self):
        opened = []
        app = SimpleNamespace(desktop_escape=False, canvas=None, sw=800, sh=600, root=SimpleNamespace())
        board = overlays.OverlayBoard(app)

        def refuse(*_args, **_kwargs):
            opened.append("window")
            raise AssertionError("overlay window")

        board._open = refuse
        board._ensure_legacy = refuse
        monitor = SimpleNamespace(id="m1", rect=(0, 0, 1920, 1080), primary=True)
        settings = desktop_settings({"desktop": {"overlay_monitors": "all"}})
        board.sync([monitor, monitor], settings)
        board.show([(10, 10, 32, 32)])
        board.lift_overlays()
        self.assertEqual(opened, [])
        self.assertIsNone(board._legacy)
        self.assertIsNone(board._root_slot)
        self.assertEqual(board.slots(), [])
        self.assertIsInstance(app.canvas, overlays._QuietCanvas)


class CloseTests(unittest.TestCase):
    def test_default_close_minimizes_and_does_not_grab(self):
        grabbed = []

        class Root:
            def __init__(self):
                self.iconified = False

            def iconify(self):
                self.iconified = True

            def winfo_children(self):
                return []

        class Picker:
            def __init__(self, app):
                grabbed.append("grab_set")
                app._close_picker = self

        root = Root()
        app = SimpleNamespace(
            root=root, config={}, desktop_escape=False, dungeon=None, _tray=None,
            _quit=lambda: grabbed.append("quit"),
        )
        with mock.patch.object(close_choice, "Picker", Picker):
            close_choice.request_close(app)
        self.assertEqual(grabbed, [])
        self.assertTrue(root.iconified)
        self.assertIn("self.grab_set()", PathText.picker())

    def test_missing_flag_also_skips_the_picker(self):
        grabbed = []

        class Root:
            def iconify(self):
                self.iconified = True

            def winfo_children(self):
                return []

        root = Root()
        app = SimpleNamespace(root=root, config={}, dungeon=None, _tray=None, _quit=lambda: None)
        with mock.patch.object(close_choice, "Picker", lambda app: grabbed.append(app)):
            close_choice.request_close(app)
        self.assertEqual(grabbed, [])
        self.assertTrue(root.iconified)

    def test_escape_on_and_ask_still_opens_the_picker(self):
        opened = []

        class Picker:
            def __init__(self, app):
                opened.append("grab_set")
                app._close_picker = self

            def focus_set(self):
                opened.append("focus")

        app = SimpleNamespace(
            root=SimpleNamespace(), config={}, desktop_escape=True,
            _quit=lambda: opened.append("quit"),
        )
        with mock.patch.object(close_choice, "picker", return_value=None), \
                mock.patch.object(close_choice, "Picker", Picker):
            close_choice.request_close(app)
        self.assertEqual(opened, ["grab_set"])


class PathText:
    @staticmethod
    def picker() -> str:
        from pathlib import Path

        return Path("cli_avatars/app/close_choice.py").read_text(encoding="utf-8")


class FocusTests(unittest.TestCase):
    def test_raise_does_not_force_focus_or_lift_overlays(self):
        calls = []
        lifted = []
        root = SimpleNamespace(
            deiconify=lambda: calls.append("deiconify"),
            lift=lambda: calls.append("lift"),
            focus_force=lambda: calls.append("focus_force"),
        )
        app = SimpleNamespace(
            root=root,
            desktop_escape=False,
            overlays=SimpleNamespace(lift_overlays=lambda: lifted.append("lift")),
        )
        window = DungeonWindow.__new__(DungeonWindow)
        window.app = app
        window.raise_window()
        self.assertEqual(calls, ["deiconify", "lift"])
        self.assertEqual(lifted, [])

    def test_second_launch_does_not_grant_foreground(self):
        self.assertFalse(single_instance._GRANT_FOREGROUND)
        fake = mock.Mock()
        with mock.patch.dict(sys.modules, {"ctypes": fake}):
            single_instance._allow_foreground(42)
        self.assertEqual(fake.windll.user32.AllowSetForegroundWindow.call_count, 0)


class TrayTests(unittest.TestCase):
    def test_tray_hides_door_and_keeps_quit_when_escape_is_off(self):
        labels = _menu(SimpleNamespace(desktop_escape=False, root=SimpleNamespace(after=lambda *_a, **_k: None)))
        self.assertNotIn("Call home", labels)
        self.assertNotIn("Door: open", labels)
        self.assertIn("Quit", labels)
        self.assertIn("Show Dungeon", labels)

    def test_tray_keeps_door_when_escape_is_on(self):
        labels = _menu(SimpleNamespace(
            desktop_escape=True, _door_label="Door: open",
            root=SimpleNamespace(after=lambda *_a, **_k: None),
        ))
        self.assertIn("Call home", labels)
        self.assertIn("Door: open", labels)
        self.assertIn("Quit", labels)


def _menu(app) -> list:
    items = []

    class MenuItem:
        def __init__(self, text, action=None, **_kwargs):
            self.text = text(None) if callable(text) else text
            items.append(self.text)

    class Menu:
        SEPARATOR = MenuItem("-", None)

        def __init__(self, *rows):
            self.items = rows

    class Icon:
        def __init__(self, *_args, **_kwargs):
            return None

        def run(self):
            return None

    pystray = SimpleNamespace(MenuItem=MenuItem, Menu=Menu, Icon=Icon)
    image = mock.Mock()
    image.copy.return_value = image
    image.resize.return_value = image
    image.convert.return_value = image
    with mock.patch.dict(sys.modules, {"pystray": pystray}), \
            mock.patch("cli_avatars.desktop.tray.HAS_PIL", True), \
            mock.patch("cli_avatars.desktop.tray.Image", create=True) as pil:
        pil.open.return_value = image
        pil.new.return_value = image
        _setup_tray(app)
    return items


class ToolbarTests(unittest.TestCase):
    def test_toolbar_omits_door_buttons_when_escape_is_off(self):
        try:
            import tkinter as tk

            root = tk.Tk()
        except Exception:
            self.skipTest("tkinter has no display")
        root.withdraw()
        try:
            from cli_avatars.app.dungeon_panes import _toolbar

            app = SimpleNamespace(
                root=root, config={}, desktop_escape=False, _chat_shown=False,
                _toggle_chat=lambda: None, _quit=lambda: None,
            )
            view = SimpleNamespace(app=app, toggle_pin=lambda: None, show_center=lambda _name: None)
            _toolbar(view, root)
            root.update_idletasks()
            found = _texts(root)
            self.assertNotIn("Door: open", found)
            self.assertNotIn("Call home", found)
            self.assertIn("Menu", found)
            self.assertIn("Quit", _menu_labels(root))
        finally:
            root.destroy()


def _texts(widget) -> list:
    found = []
    try:
        found.append(widget.cget("text"))
    except Exception:
        pass
    for child in widget.winfo_children():
        found.extend(_texts(child))
    return found


def _menu_labels(widget) -> list:
    found = []
    try:
        menu_name = str(widget.cget("menu") or "")
    except Exception:
        menu_name = ""
    if menu_name:
        menu = widget.nametowidget(menu_name)
        end = menu.index("end")
        if end is not None:
            for index in range(end + 1):
                if menu.type(index) == "command":
                    found.append(menu.entrycget(index, "label"))
    for child in widget.winfo_children():
        found.extend(_menu_labels(child))
    return found


if __name__ == "__main__":
    unittest.main()
