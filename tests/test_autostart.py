"""AUTOSTART.1: start with Windows per user (HKCU Run), opening in the tray. The registry is faked; no Tk."""

import re
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

from cli_avatars.desktop import autostart

ROOT = Path(__file__).resolve().parent.parent
RUN = r"Software\Microsoft\Windows\CurrentVersion\Run"


class FakeKey:
    def __init__(self, values):
        self.values = values

    def __enter__(self):
        return self

    def __exit__(self, *_exc):
        return False


class FakeReg:
    """``winreg``'s calls on a dict per (root, subkey); records every root opened."""

    HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE = "HKCU", "HKLM"
    KEY_QUERY_VALUE, KEY_SET_VALUE, REG_SZ = 1, 2, 1

    def __init__(self):
        self.keys, self.roots = {}, []

    def CreateKeyEx(self, root, sub, _reserved=0, _access=0):
        self.roots.append(root)
        return FakeKey(self.keys.setdefault((root, sub), {}))

    def OpenKey(self, root, sub, _reserved=0, _access=0):
        self.roots.append(root)
        if (root, sub) not in self.keys:
            raise FileNotFoundError(sub)
        return FakeKey(self.keys[(root, sub)])

    def SetValueEx(self, key, name, _reserved, kind, value):
        key.values[name] = (kind, value)

    def QueryValueEx(self, key, name):
        if name not in key.values:
            raise FileNotFoundError(name)
        return key.values[name][1], key.values[name][0]

    def DeleteValue(self, key, name):
        if name not in key.values:
            raise FileNotFoundError(name)
        del key.values[name]


class AutostartTest(unittest.TestCase):
    def test_turning_it_on_writes_the_run_value_and_off_removes_it(self):
        reg = FakeReg()
        self.assertFalse(autostart.enabled(reg, "win32"))
        with mock.patch.object(sys, "frozen", True, create=True), \
                mock.patch.object(sys, "executable", r"C:\Apps\CLI Avatars\cli-avatars.exe"):
            self.assertTrue(autostart.set_enabled(True, reg, "win32"))
        self.assertEqual(reg.keys[("HKCU", RUN)]["CLI Avatars"],
                         (reg.REG_SZ, r'"C:\Apps\CLI Avatars\cli-avatars.exe" --tray'))
        self.assertTrue(autostart.enabled(reg, "win32"))
        self.assertFalse(autostart.set_enabled(False, reg, "win32"))
        self.assertNotIn("CLI Avatars", reg.keys[("HKCU", RUN)])
        self.assertFalse(autostart.set_enabled(False, reg, "win32"))

    def test_per_user_only(self):
        reg = FakeReg()
        autostart.set_enabled(True, reg, "win32")
        autostart.set_enabled(False, reg, "win32")
        self.assertEqual(set(reg.roots), {"HKCU"})

    def test_off_windows_it_is_a_no_op(self):
        reg = FakeReg()
        self.assertFalse(autostart.set_enabled(True, reg, "linux"))
        self.assertFalse(autostart.enabled(reg, "linux"))
        self.assertEqual((reg.keys, reg.roots), ({}, []))

    def test_the_start_flag_hides_to_the_tray_once_its_icon_is_up(self):
        waits, hidden = [], []
        app = SimpleNamespace(_tray=SimpleNamespace(visible=False),
                              root=SimpleNamespace(after=lambda ms, fn: waits.append(fn)))
        autostart.start_in_tray(app, hidden.append)
        self.assertEqual((len(waits), hidden), (1, []))
        app._tray.visible = True
        waits.pop()()
        self.assertEqual((waits, hidden), ([], [app]))

    def test_without_a_tray_it_still_minimizes_after_the_last_try(self):
        waits, hidden = [], []
        app = SimpleNamespace(_tray=None, root=SimpleNamespace(after=lambda ms, fn: waits.append(fn)))
        autostart.start_in_tray(app, hidden.append, tries=2)
        while waits:
            waits.pop()()
        self.assertEqual(hidden, [app])

    def test_main_reads_the_start_flag(self):
        text = (ROOT / "cli_avatars" / "app" / "main.py").read_text(encoding="utf-8")
        self.assertIn("autostart.FLAG in args", text)
        self.assertLess(text.index("single_instance.gate("), text.index("autostart.start_in_tray("))


class InstallerTest(unittest.TestCase):
    def test_the_installer_offers_the_task_per_user_unchecked(self):
        text = (ROOT / "packaging" / "installer.iss").read_text(encoding="utf-8")
        self.assertRegex(text, r'Name: "autostart"; Description: "[^"]*Windows[^"]*";[^\n]*Flags: unchecked')
        line = next(x for x in text.splitlines() if x.startswith("Root:") and "Tasks: autostart" in x)
        self.assertIn("Root: HKCU;", line)
        self.assertIn(RUN, line)
        self.assertIn('ValueName: "CLI Avatars"', line)
        self.assertIn('--tray', line)
        self.assertIn("uninsdeletevalue", line)
        self.assertNotIn("HKLM", text)
        self.assertTrue(re.search(r'^Root: HKCU;[^\n]*ValueType: none;[^\n]*uninsdeletevalue', text, re.M),
                        "uninstall removes a value the Settings box wrote")


if __name__ == "__main__":
    unittest.main()
