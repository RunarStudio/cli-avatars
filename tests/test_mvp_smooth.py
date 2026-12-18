"""T2765: the single window on a small screen: «Te toca» and Backlog rules, a smooth sash drag, task rows updated in
place, a detail panel and preview that never cut. The window runs as a child ``probe`` (exit 77 without Tk)."""

from __future__ import annotations

import shutil
import subprocess  # noqa: TID251  # runs the Tk probe as a child
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cli_avatars.app import mvp_tasks  # noqa: E402
from cli_avatars_mcp import task_verbs  # noqa: E402

S1 = "11111111-aaaa-4bbb-8ccc-000000000001"
CHECKS = ("sash drag keeps the map image", "release repaints once", "motion events coalesce",
          "size binding is the root's own",
          "unchanged refresh builds nothing", "a changed task keeps its row", "backlog is collapsed",
          "backlog opens in one click", "a row click opens its detail", "preview is capped and scrolls",
          "detail panel is never cut at 100%", "detail panel is never cut at 150%")


def _note(path: Path, body: str = "", **meta) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    head = ["---", *[f"{key}: {value}" for key, value in meta.items()], "---", "", f"# {meta.get('title', '')}", ""]
    path.write_text("\n".join(head) + body, encoding="utf-8")


def seed(root: Path) -> None:
    """Made-up tasks, one per rule."""
    tasks = root / "1-Projects" / "faro" / "tasks"
    _note(tasks / "turno.md", title="Turno del dueño", status="todo", turn="owner")
    _note(tasks / "humano.md", title="Turno humano", status="todo", turn="human")
    _note(tasks / "bloqueada.md", title="Bloqueada", status="blocked")
    _note(tasks / "espera.md", title="Espera respuesta", status="todo", waiting="un visto bueno", turn="claude")
    _note(tasks / "input.md", title="Pide datos", status="todo", needs_input="true", turn="claude")
    _note(tasks / "pregunta.md", "\n## Open questions\n\n- [ ] Q: ¿Azul o verde?\n", title="Pregunta", status="todo",
          turn="claude")
    _note(tasks / "contestada.md", "\n## Open questions\n\n- [x] Q: ¿Alto? → A: Sí\n", title="Contestada",
          status="todo", turn="claude")
    _note(tasks / "doing.md", title="En marcha", status="doing")
    _note(tasks / "libre.md", title="Libre", status="todo")
    _note(tasks / "backlog.md", title="Para luego", status="backlog", turn="claude")
    _note(tasks / "hecha.md", title="Hecha", status="done")
    area = root / "2-Areas" / "huerto"
    area.mkdir(parents=True)
    (area / "TASK.md").write_text("# Regar\n\n- status: todo\n", encoding="utf-8")


class Rules(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        self.root = Path(tmp) / "vault"
        seed(self.root)
        self.groups = mvp_tasks.classify(mvp_tasks.load_tasks(self.root))

    def titles(self, key: str) -> set[str]:
        return {t.title for t in self.groups[key]}

    def test_te_toca_takes_owner_turn_blocked_waiting_input_and_open_questions(self):
        self.assertEqual(self.titles("te_toca"), {"Turno del dueño", "Turno humano", "Bloqueada", "Espera respuesta",
                                                  "Pide datos", "Pregunta"})

    def test_unassigned_todo_and_backlog_leave_the_active_lists(self):
        self.assertEqual(self.titles(mvp_tasks.BACKLOG), {"Libre", "Para luego", "Regar"})
        self.assertEqual(self.titles("esperando"), {"Contestada"})
        self.assertEqual(self.titles("a_medias"), {"En marcha"})
        self.assertEqual(mvp_tasks.TITLES[mvp_tasks.BACKLOG], "Backlog")

    def test_task_next_skips_te_toca_and_reaches_backlog_last(self):
        picked = []
        for _ in range(4):
            out = task_verbs.task_next(S1, root=self.root)
            if not out["task"]:
                break
            picked.append((out["title"], out["turn"]))
            path = self.root / out["task"]
            note = path / "TASK.md" if path.is_dir() else path
            note.write_text("---\ntitle: x\nstatus: done\n---\n", encoding="utf-8")
        self.assertEqual(picked, [("En marcha", "A medias"), ("Contestada", "Esperando"), ("Libre", "Backlog"),
                                  ("Para luego", "Backlog")])


class Window(unittest.TestCase):
    def test_on_screen(self):
        proc = subprocess.run([sys.executable, str(Path(__file__).resolve()), "probe"], cwd=ROOT,
                              capture_output=True, text=True, timeout=150)
        if proc.returncode == 77:
            self.skipTest("tkinter has no display")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        for name in CHECKS:
            self.assertIn(f"ok {name}", proc.stdout)


def probe() -> int:
    try:
        import tkinter as tk

        root = tk.Tk()
    except Exception:
        return 77
    import os
    from types import SimpleNamespace

    from PIL import ImageTk

    from cli_avatars.app import detail_panel, mvp_panel
    from cli_avatars.app.dungeon_window import DungeonWindow

    def check(name: str, ok: bool, detail: object = "") -> None:
        print(f"ok {name}" if ok else f"FAIL {name} {detail}")
        if not ok:
            failed.append(name)

    def pump(n: int = 5) -> None:
        for _ in range(n):
            root.update()

    def made(widget) -> set[str]:
        out = {str(widget)}
        for child in widget.winfo_children():
            out |= made(child)
        return out

    def cut(panel) -> list[str]:
        """Mapped widgets squeezed below what they ask, and what lies past the panel with no scrollbar to reach it."""
        top, box = panel.frame, panel.box
        out, stack = [], [top]
        limit = top.winfo_rooty() + top.winfo_height()
        if box.bar.winfo_ismapped():
            limit = box.inner.winfo_rooty() + box.inner.winfo_height()
        while stack:
            widget = stack.pop()
            stack.extend(widget.winfo_children())
            if not widget.winfo_ismapped() or widget.winfo_manager() != "pack":
                continue
            squeezed = widget.winfo_height() + 2 < widget.winfo_reqheight() and widget.winfo_class() != "Canvas"
            squeezed |= widget.winfo_class() in ("Label", "Button") and widget.winfo_width() + 4 < widget.winfo_reqwidth()
            if squeezed or widget.winfo_rooty() + 1 > limit:  # a canvas here is a viewport with its own scrollbars
                out.append(f"{widget.winfo_class()} {widget.winfo_height()}/{widget.winfo_reqheight()}")
        return out

    failed: list[str] = []
    tmp = tempfile.mkdtemp()
    os.environ["CLI_AVATARS_DATA_DIR"] = tmp
    vault = Path(tmp) / "vault"
    seed(vault)
    _note(vault / "1-Projects" / "faro" / "tasks" / "larga.md", title="Larga", status="doing",
          next=" ".join(["Una siguiente acción muy larga que no cabe en tres líneas."] * 8))
    config = {"ui": {"mvp": True}, "vault": {"root": str(vault)}, "sound": {"cues": False}}
    app = SimpleNamespace(root=root, config=config, desktop_escape=False, _quit=lambda: None,
                          _toggle_chat=lambda: None, _create_hud_win=lambda: None, _chat_shown=False)
    view = DungeonWindow(app)
    app.dungeon = view
    view.build(offscreen=False)
    root.deiconify()
    root.geometry("1366x700+0+0")
    pump(10)
    scene = view.scene
    painter = scene._rooms_painter
    photos = []
    real_photo, real_view = ImageTk.PhotoImage, painter.view
    ImageTk.PhotoImage = lambda *a, **k: photos.append(1) or real_photo(*a, **k)
    painter.view = lambda box, camera=None: real_view(box, camera) % 3 + 1
    sash = next(w for w in view._right.master.winfo_children()
                if isinstance(w, tk.Canvas) and str(w.cget("cursor")) == "sb_h_double_arrow")
    edge = view._right.master.winfo_rootx() + view._right.master.winfo_width()
    for width in range(360, 440, 4):
        view.drag_dock(view._right, SimpleNamespace(x_root=edge - width), 200, 720)
        pump(1)
    check("sash drag keeps the map image", not photos, len(photos))
    sash.event_generate("<ButtonRelease-1>")
    pump(2)
    check("release repaints once", 1 <= len(photos) <= 1 + len(painter._base.info.get("occluders") or []),
          len(photos))
    painter.view = real_view
    ImageTk.PhotoImage = real_photo
    steps, real_drag = [], view.drag_dock
    view.drag_dock = lambda *a: steps.append(1) or real_drag(*a)
    for n in range(4):
        sash.event_generate("<B1-Motion>", x=0, y=300, rootx=edge - 380 - n * 3, rooty=300)
    pump(1)
    sash.event_generate("<ButtonRelease-1>")
    pump(1)
    check("motion events coalesce", len(steps) == 1, len(steps))
    check("size binding is the root's own", not root.bind("<Configure>")
          and any("<Configure>" in root.bind_class(tag) for tag in root.bindtags()[:1]), root.bindtags())

    panel = view._mvp_panel
    mvp_panel.refresh(view)
    pump()
    before = made(panel.inner)
    mvp_panel.refresh(view)
    pump()
    check("unchanged refresh builds nothing", made(panel.inner) == before, len(made(panel.inner) ^ before))
    rel = "1-Projects/faro/tasks/doing.md"
    row = panel.rows[rel]
    _note(vault / rel, title="En marcha ya", status="blocked")
    mvp_panel.refresh(view)
    pump()
    texts = [w.cget("text") for w in tree(panel.rows[rel]) if "text" in w.keys()]
    check("a changed task keeps its row", panel.rows[rel] is row and "En marcha ya" in texts, texts)
    hidden = [panel.rows[r] for r in panel.rows if r.endswith(("libre.md", "backlog.md"))]
    head = panel.backlog_head
    check("backlog is collapsed", head.winfo_ismapped() and "Backlog / ocultas  (3)" in head.cget("text")
          and hidden and not any(r.winfo_ismapped() for r in hidden), head.cget("text"))
    head.event_generate("<Button-1>")
    pump()
    check("backlog opens in one click", all(r.winfo_ismapped() for r in hidden))
    larga = "1-Projects/faro/tasks/larga.md"
    panel.rows[larga].event_generate("<Button-1>")
    pump()
    shown = getattr(view, "_detail", None)
    check("a row click opens its detail", shown is not None and shown.shown() and shown.rel == larga
          and panel.selected == larga)
    box = panel.preview_box
    check("preview is capped and scrolls", box.canvas.winfo_height() <= mvp_panel.PREVIEW_MAX + 2
          and box.inner.winfo_reqheight() > box.canvas.winfo_height() and box.bar.winfo_ismapped(),
          (box.canvas.winfo_height(), box.inner.winfo_reqheight()))
    for label, scaling in (("100%", 96 / 72), ("150%", 144 / 72)):
        root.tk.call("tk", "scaling", scaling)
        from text_fonts import reapply

        reapply(root)
        detail = detail_panel.open_task(view, vault, larga)
        root.clipboard_clear()
        root.clipboard_append("Pieza\tCantidad\nTornillo\t12\n")
        detail.data.paste()
        detail.show_tab("datos")
        pump(8)
        bad = cut(detail)
        for tab in detail_panel.TABS[1:]:
            detail.show_tab(tab)
            pump(4)
            bad += [f"{tab}: {c}" for c in cut(detail)]
        detail.show_tab("datos")
        check(f"detail panel is never cut at {label}", not bad, bad[:6])
        if len(sys.argv) > 2:
            pump(4)
            shot(root, Path(sys.argv[2]) / f"detail-{label.rstrip('%')}.png")
    root.destroy()
    shutil.rmtree(tmp, ignore_errors=True)
    return 1 if failed else 0


def tree(widget) -> list:
    out = [widget]
    for child in widget.winfo_children():
        out += tree(child)
    return out


def shot(root, path: Path) -> None:
    """Captures for the post: X only, skipped elsewhere."""
    try:
        from PIL import ImageGrab

        x, y = root.winfo_rootx(), root.winfo_rooty()
        ImageGrab.grab((x, y, x + root.winfo_width(), y + root.winfo_height())).save(path)
    except Exception:
        return


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "probe":
        raise SystemExit(probe())
    unittest.main()
