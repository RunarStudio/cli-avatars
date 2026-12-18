"""MVP increment 2: one window, tasks on the right, legacy chrome behind ``ui.mvp``.

Pure checks run here. The on-screen window runs in this file as ``probe`` (exit 77 without Tk).
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cli_avatars.app.mvp_tasks import (  # noqa: E402
    badge,
    chrome_visible,
    classify,
    load_tasks,
    mvp_vault_root,
    preview,
    toolbar_visible,
    who,
)
from cli_avatars.desktop.settings import desktop_settings, mvp_enabled, with_mvp  # noqa: E402


def _note(**meta) -> str:
    lines = ["---"]
    for key, value in meta.items():
        lines.append(f"{key}: {value}")
    lines += ["---", ""]
    return "\n".join(lines)


def seed_vault(root: Path) -> None:
    """A handful of task notes. PARA folders are created with the files."""
    tasks = root / "1-Projects" / "lantern" / "tasks"
    tasks.mkdir(parents=True)
    (tasks / "review-gate.md").write_text(_note(
        title="Review the gate", status="blocked", turn="daniel", waiting="a look",
        next="Say if the gate opens",
    ), encoding="utf-8")
    (tasks / "answer.md").write_text(_note(title="Answer Daniel", status="doing", turn="Daniel"), encoding="utf-8")
    (tasks / "walk-cycle.md").write_text(_note(
        title="Walk cycle", status="doing", taken_by="grok", next="Finish the walk cycle",
    ), encoding="utf-8")
    (tasks / "read-notes.md").write_text(_note(title="Read the notes", status="review"), encoding="utf-8")
    (tasks / "held.md").write_text(_note(title="Held by the imp", status="todo", taken_by="imp"), encoding="utf-8")
    (tasks / "sprint.md").write_text(_note(title="Sprint plate", status="in_progress"), encoding="utf-8")
    (tasks / "queue-mail.md").write_text(_note(title="Queue the mail", status="todo"), encoding="utf-8")
    (tasks / "later.md").write_text(_note(title="Later sketch", status="queued"), encoding="utf-8")
    (tasks / "old-sign.md").write_text(_note(
        title="Old sign", status="done", turn="daniel", waiting="ignore me",
    ), encoding="utf-8")
    (tasks / "boxed.md").write_text(_note(title="Boxed", status="archived"), encoding="utf-8")
    (tasks / "shouted.md").write_text(_note(title="Shouted done", status="Done"), encoding="utf-8")
    area = root / "2-Areas" / "home"
    area.mkdir(parents=True)
    (area / "TASK.md").write_text(_note(title="Water the plants", status="todo", next="Sunday"), encoding="utf-8")


class FlagTests(unittest.TestCase):
    def test_mvp_defaults_on_and_false_turns_it_off(self):
        self.assertTrue(mvp_enabled({}))
        self.assertTrue(mvp_enabled({"ui": {}}))
        self.assertTrue(mvp_enabled({"ui": {"mvp": True}}))
        self.assertTrue(mvp_enabled({"ui": {"mvp": "no"}}))
        self.assertTrue(mvp_enabled({"ui": {"mvp": 0}}))
        self.assertFalse(mvp_enabled({"ui": {"mvp": False}}))
        raw = {"ui": {"mvp": True, "theme": "dark"}, "desktop": {"escape": False}}
        off = with_mvp(raw, False)
        self.assertTrue(raw["ui"]["mvp"])
        self.assertEqual(off["ui"]["theme"], "dark")
        self.assertFalse(off["ui"]["mvp"])
        self.assertFalse(mvp_enabled(off))
        self.assertTrue(mvp_enabled(with_mvp(off, True)))
        self.assertEqual(off["desktop"], {"escape": False})

    def test_desktop_escape_stays_off_by_default(self):
        self.assertFalse(desktop_settings({}).escape)
        self.assertFalse(desktop_settings({"ui": {"mvp": True}}).escape)
        self.assertTrue(desktop_settings({"desktop": {"escape": True}}).escape)


class VaultTests(unittest.TestCase):
    def test_unset_root_uses_the_data_dir_vault(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = Path(tmp) / "data"
            found = mvp_vault_root({}, data)
            self.assertEqual(found, data / "vault")
            for name in ("1-Projects", "2-Areas", "3-Resources", "4-Archive"):
                self.assertTrue((found / name).is_dir(), name)
            self.assertEqual(load_tasks(found), [])
            custom = Path(tmp) / "notes"
            custom.mkdir()
            chosen = mvp_vault_root({"vault": {"root": str(custom)}}, data)
            self.assertEqual(chosen, custom)
            self.assertTrue((custom / "1-Projects").is_dir())
            self.assertEqual(mvp_vault_root({"vault": {"root": "notes"}}, data), data / "vault")

    def test_sources_do_not_name_another_vault(self):
        for rel in ("cli_avatars/app/mvp_tasks.py", "cli_avatars/app/mvp_panel.py", "cli_avatars/desktop/settings.py"):
            self.assertNotIn("RuneIsaRaido", (ROOT / rel).read_text(encoding="utf-8"), rel)


class ClassifyTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        seed_vault(self.root)
        self.groups = classify(load_tasks(self.root))

    def tearDown(self):
        self._tmp.cleanup()

    def _titles(self, key: str) -> set[str]:
        return {task.title for task in self.groups[key]}

    def test_three_lists_and_closed_count(self):
        self.assertEqual(self._titles("te_toca"), {"Review the gate", "Answer Daniel"})
        self.assertEqual(self._titles("a_medias"), {"Walk cycle", "Read the notes", "Held by the imp", "Sprint plate"})
        self.assertEqual(self._titles("esperando"), {"Later sketch"})
        self.assertEqual(self._titles("backlog"), {"Queue the mail", "Water the plants"})
        self.assertEqual(self._titles("closed"), {"Old sign", "Boxed", "Shouted done"})

    def test_badge_turn_and_preview(self):
        gate = next(task for task in self.groups["te_toca"] if task.title == "Review the gate")
        plants = next(task for task in self.groups["backlog"] if task.title == "Water the plants")
        walk = next(task for task in self.groups["a_medias"] if task.title == "Walk cycle")
        self.assertEqual(badge(gate), "Projects · lantern")
        self.assertEqual(who(gate), "daniel")
        self.assertEqual(badge(plants), "Areas · home")
        self.assertEqual(who(walk), "grok")
        shown = preview(gate)
        self.assertEqual(shown["title"], "Review the gate")
        self.assertEqual(shown["status"], "blocked")
        self.assertEqual(shown["next"], "Say if the gate opens")
        self.assertTrue(shown["path"].endswith("1-Projects/lantern/tasks/review-gate.md"), shown["path"])
        self.assertNotIn("\\", shown["path"])
        self.assertFalse(Path(shown["path"]).is_absolute())


class ChromeTests(unittest.TestCase):
    def test_legacy_names_hide_when_mvp_is_on(self):
        hidden = ("throne", "chat", "board", "more", "recap", "mailroom", "repos", "memory", "sessions", "memmap",
                  "forum", "log")
        self.assertEqual(chrome_visible({}), ())
        self.assertEqual(chrome_visible({"ui": {"mvp": False}}), hidden)
        self.assertEqual(toolbar_visible({}), ("refresh", "settings"))
        self.assertIn("chat", toolbar_visible({"ui": {"mvp": False}}))
        self.assertIn("board", toolbar_visible({"ui": {"mvp": False}}))
        self.assertIn("more", toolbar_visible({"ui": {"mvp": False}}))

    def test_on_screen_window(self):
        proc = subprocess.run(
            [sys.executable, str(Path(__file__).resolve()), "probe"],
            cwd=ROOT, capture_output=True, text=True, timeout=120,
        )
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for name in ("mvp hides legacy chrome", "mvp shows the three lists", "preview is read only",
                     "tasks focus stays in this window", "throne stays off the centre",
                     "legacy chrome is back"):
            self.assertIn(f"ok {name}", proc.stdout)


def probe() -> int:
    """Build the on-screen window both ways. Prints ``ok <check>``."""
    try:
        import tkinter as tk
    except Exception:
        return 77
    try:
        root = tk.Tk()
    except Exception:
        return 77

    from types import SimpleNamespace

    from cli_avatars.app.dungeon_window import DungeonWindow

    def check(name: str, ok: bool, detail: object = "") -> None:
        if not ok:
            print(f"FAIL {name} {detail}")
            raise SystemExit(1)
        print(f"ok {name}")

    def mapped(widget) -> bool:
        try:
            return bool(widget.winfo_ismapped())
        except tk.TclError:
            return False

    def texts(widget) -> list[str]:
        found = []
        try:
            if mapped(widget):
                found.append(str(widget.cget("text")))
        except tk.TclError:
            pass
        for child in widget.winfo_children():
            found.extend(texts(child))
        return found

    def build(vault: Path, mvp: bool, escape: bool):
        host_root = tk.Tk() if root is None else root
        config = {"ui": {"mvp": mvp}, "vault": {"root": str(vault)}, "desktop": {"escape": escape}}
        app = SimpleNamespace(
            root=host_root, config=config, desktop_escape=escape, _quit=lambda: None, _toggle_chat=lambda: None,
            _create_hud_win=lambda: None, _chat_shown=False,
        )
        view = DungeonWindow(app)
        app.dungeon = view
        view.build(offscreen=False)
        host_root.deiconify()
        host_root.geometry("1200x760+40+40")
        host_root.update()
        return app, view

    with tempfile.TemporaryDirectory() as tmp:
        vault = Path(tmp) / "vault"
        seed_vault(vault)
        try:
            app, view = build(vault, True, True)
            panel = view._mvp_panel
            shown = texts(app.root)
            check("mvp hides legacy chrome",
                  not mapped(app._chat_btn) and not mapped(app._tasks_btn) and not mapped(view._more_btn)
                  and not mapped(view._door_btn) and not mapped(view._home_btn) and not mapped(view._rtab_chat)
                  and mapped(view._mvp_refresh_btn) and mapped(view._mvp_settings_btn)
                  and view.scene.winfo_manager() == "pack" and panel.frame.winfo_ismapped(),
                  shown)
            check("mvp shows the three lists",
                  any(line.startswith("Te toca") for line in shown)
                  and any(line.startswith("A medias") for line in shown)
                  and any(line.startswith("Esperando") for line in shown)
                  and any(line.startswith("Hechas") for line in shown)
                  and "Review the gate" in shown and "Walk cycle" in shown and "Later sketch" in shown
                  and any("Backlog / ocultas  (2)" in line for line in shown)
                  and "Queue the mail" not in shown and "Water the plants" not in shown and "Old sign" not in shown,
                  shown)
            width = view._right.winfo_width()
            check("tasks column width", 300 <= width <= 420, width)
            rel = next(key for key in panel.rows if key.endswith("review-gate.md"))
            panel.rows[rel].event_generate("<Button-1>")
            app.root.update()
            check("preview is read only",
                  panel.preview_title.cget("text") == "Review the gate"
                  and "gate opens" in panel.preview_next.cget("text")
                  and panel.preview_path.cget("text").endswith("review-gate.md")
                  and not Path(panel.preview_path.cget("text")).is_absolute())
            view.show_center("tasks")
            app.root.update()
            check("tasks focus stays in this window",
                  getattr(view, "_kanban", None) is None and panel.frame.winfo_ismapped()
                  and view._center == "dungeon")
            view.show_center("throne")
            app.root.update()
            check("throne stays off the centre", view._center == "dungeon" and not view._throne.winfo_ismapped())
        finally:
            try:
                root.destroy()
            except tk.TclError:
                pass

        root = None
        legacy = tk.Tk()
        try:
            config_root = legacy
            # build() above closed over the first root. Call the pieces again with this one.
            config = {"ui": {"mvp": False}, "vault": {"root": str(vault)}, "desktop": {"escape": True}}
            app = SimpleNamespace(
                root=config_root, config=config, desktop_escape=True, _quit=lambda: None, _toggle_chat=lambda: None,
                _create_hud_win=lambda: None, _chat_shown=False,
            )
            view = DungeonWindow(app)
            app.dungeon = view
            view.build(offscreen=False)
            config_root.deiconify()
            config_root.geometry("1200x760+40+40")
            config_root.update()
            labels = [view._more_menu.entrycget(i, "label") for i in range(view._more_menu.index("end") + 1)
                      if view._more_menu.type(i) != "separator"]
            check("legacy chrome is back",
                  mapped(app._chat_btn) and mapped(app._tasks_btn) and mapped(view._more_btn)
                  and mapped(view._door_btn) and mapped(view._home_btn)
                  and "Throne" in labels and "Recap" in labels and "Mailroom" in labels and "Repos" in labels
                  and "Memory" in labels and "Sessions" in labels and "Memory map" in labels
                  and "Foro" in labels and "Log" in labels
                  and not hasattr(view, "_mvp_bar"))
            view.show_center("throne")
            config_root.update()
            check("legacy throne opens", view._center == "throne" and view._throne.winfo_ismapped())
        finally:
            try:
                legacy.destroy()
            except tk.TclError:
                pass
    return 0


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "probe":
        raise SystemExit(probe())
    unittest.main()
