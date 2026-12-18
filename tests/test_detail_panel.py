"""MVP.4: the detail panel on screen, run as a child ``probe`` (exit 77 without Tk); pure checks stay in-process."""

from __future__ import annotations

import subprocess  # noqa: TID251  # runs the Tk probe as a child
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHECKS = ("panel opens inside the window", "datos is the first tab", "paste adds a table", "wake row is compact",
          "notes show the body only", "edits wait for the autosave",
          "esc closes and saves", "checklist ticks", "related note", "exchange entry", "wake flushes first",
          "mitosis plays over the row", "missing cli is a notice", "conflict offers reload",
          "wake row at the foot", "live shows the question", "answer gives the turn back", "archive asks first",
          "archive closes the task")


class DetailPanelTests(unittest.TestCase):
    def test_on_screen_panel(self):
        proc = subprocess.run([sys.executable, str(Path(__file__).resolve()), "probe"], cwd=ROOT,
                              capture_output=True, text=True, timeout=120)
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
    import tempfile
    from types import SimpleNamespace

    sys.path.insert(0, str(ROOT))
    from cli_avatars.app import detail_panel, wake_wire
    from cli_avatars.app.dungeon_window import DungeonWindow
    from cli_avatars.runner.cli_runner import CliRejected

    def check(name: str, ok: bool, detail: object = "") -> None:
        if not ok:
            print(f"FAIL {name} {detail}")
            raise SystemExit(1)
        print(f"ok {name}")

    def pump(n: int = 5) -> None:
        for _ in range(n):
            root.update()

    with tempfile.TemporaryDirectory() as tmp:
        vault = Path(tmp) / "vault"
        note = vault / "1-Projects" / "faro" / "tasks" / "pulir-lente.md"
        note.parent.mkdir(parents=True)
        note.write_text("---\ntitle: Pulir la lente\nstatus: todo\n---\n\n# Pulir la lente\n\nPolvo de sal.\n"
                        "\n## Checklist de cierre\n\n- [ ] Lente limpia\n", encoding="utf-8")
        config = {"ui": {"mvp": True}, "vault": {"root": str(vault)}, "sound": {"cues": False}}
        app = SimpleNamespace(root=root, config=config, desktop_escape=False, _quit=lambda: None,
                              _toggle_chat=lambda: None, _create_hud_win=lambda: None, _chat_shown=False)
        view = DungeonWindow(app)
        app.dungeon = view
        view.build(offscreen=False)
        root.deiconify()
        root.geometry("1366x768+0+0")
        pump(10)
        rel = "1-Projects/faro/tasks/pulir-lente.md"
        tops = [w for w in root.winfo_children() if isinstance(w, tk.Toplevel)]
        panel = detail_panel.open_task(view, vault, rel)
        pump()
        check("panel opens inside the window",
              panel.shown() and panel.frame.winfo_toplevel() is root and panel.frame.winfo_manager() == "place"
              and [w for w in root.winfo_children() if isinstance(w, tk.Toplevel)] == tops
              and panel.heading.cget("text") == "Pulir la lente")
        check("datos is the first tab", panel.tab == "datos" and panel.data.room == note.with_suffix(""))
        root.clipboard_clear()
        root.clipboard_append("Pieza\tCantidad\nTornillo\t12\n")
        panel.data.paste()
        pump()
        name = panel.data.sel or ""
        check("paste adds a table", name.endswith(".csv") and panel.data.cells[1][1].get() == "12"
              and (note.with_suffix("") / "resources" / name).is_file()
              and "Datos  1" in panel.tabs["datos"][0].cget("text"), name)
        check("wake row is compact", panel.wake.frame.winfo_height() <= 80, panel.wake.frame.winfo_height())
        panel.box.canvas.yview_moveto(0.0)
        pump()
        bottom = panel.frame.winfo_rooty() + panel.frame.winfo_height()
        wake_bottom = panel.wake.frame.winfo_rooty() + panel.wake.frame.winfo_height()
        check("wake row at the foot", 0 <= bottom - wake_bottom <= 12 and panel.box.inner not in
              _ancestors(panel.wake.frame), (bottom, wake_bottom))
        panel.show_tab("notas")
        pump()
        body = panel.text.get("1.0", "end-1c")
        check("notes show the body only", body.startswith("# Pulir la lente") and "status:" not in body, body)
        panel.text.insert("end", "Con gamuza.\n")
        pump()
        check("edits wait for the autosave", panel.draft.dirty and "gamuza" not in note.read_text(encoding="utf-8"))
        root.focus_force()
        panel.text.focus_set()
        pump()
        panel.text.event_generate("<Escape>")
        pump()
        saved = note.read_text(encoding="utf-8")
        check("esc closes and saves", not panel.shown() and "Con gamuza." in saved and saved.startswith("---\ntitle"))
        panel = detail_panel.open_task(view, vault, rel)
        panel.show_tab("checklist")
        pump()
        panel._toggle(0)
        panel.item.insert(0, "Foto final")
        panel._add_item()
        panel._save()
        text = note.read_text(encoding="utf-8")
        check("checklist ticks", "- [x] Lente limpia" in text and "- [ ] Foto final" in text
              and panel.tabs["checklist"][0].cget("text") == "Checklist  1/2", text)
        panel.related.insert(0, "Medidas")
        panel._add_related()
        made = note.with_suffix("") / "medidas.md"
        check("related note", made.is_file() and "](pulir-lente/medidas.md)" in note.read_text(encoding="utf-8"))
        panel.say.insert(0, "Mirar el aro")
        panel._add_entry()
        check("exchange entry", "Mirar el aro" in panel.log.get("1.0", "end")
              and "Mirar el aro" in (note.with_suffix("") / "exchange.md").read_text(encoding="utf-8"))
        started = []

        class Proc:
            def poll(self):
                return None

        real = wake_wire.wake
        wake_wire.wake = lambda cli, **kw: real(cli, **{**kw, "opener": lambda c, a, cwd: started.append(a) or Proc()})
        try:
            panel.text.insert("end", "Antes del Wake.\n")
            panel._wake("claude", False)
            check("wake flushes first", "Antes del Wake." in note.read_text(encoding="utf-8")
                  and started and "--session-id" in started[0]
                  and (note.with_suffix("") / "handover.md").is_file())
            pump()
            check("mitosis plays over the row", panel.wake._overlay is not None
                  and panel.wake._overlay.winfo_manager() == "place")
            wake_wire.wake = lambda cli, **kw: real(cli, **{**kw, "opener": _raise(CliRejected("binary not found"))})
            panel._wake("cursor", True)
            check("missing cli is a notice", "Cursor could not start" in panel.status.cget("text"))
        finally:
            wake_wire.wake = real
        panel.text.insert("end", "Mío.\n")
        pump()
        note.write_text(note.read_text(encoding="utf-8") + "Obsidian.\n", encoding="utf-8")
        panel._save()
        pump()
        check("conflict offers reload", panel.draft.conflict and panel.conflict.winfo_manager() == "pack"
              and "Mío." not in note.read_text(encoding="utf-8"))
        panel._reload()
        from cli_avatars_mcp import task_verbs
        from vault import room_read

        panel.close()
        pump()
        panel = detail_panel.open_task(view, vault, rel)
        session = "33333333-aaaa-4bbb-8ccc-000000000003"
        task_verbs.task_take(session, rel, root=vault)
        task_verbs.task_ask(session, rel, "¿Archivo la tarea?", root=vault)
        import time

        end = time.time() + 2.6
        while time.time() < end and panel.foot.state != "asking":
            pump()
            time.sleep(0.05)
        check("live shows the question", panel.foot.state == "asking" and "¿Archivo la tarea?" in
              panel.foot.words.cget("text") and panel.foot.reply.winfo_manager() == "pack"
              and "Te toca" in panel.foot.head.cget("text"), panel.foot.head.cget("text"))
        panel.foot.answer.insert(0, "Sí, archívala.")
        panel.foot._send()
        pump()
        check("answer gives the turn back", task_verbs.task_answer(session, rel, root=vault)["answer"] ==
              "Sí, archívala." and room_read.room(vault, rel).turn == "claude" and panel.foot.state == "working")
        panel.archive.ask.invoke()
        pump()
        check("archive asks first", panel.archive.sure.winfo_manager() == "pack" and panel.shown()
              and room_read.room(vault, rel).status != "archived")
        panel.archive._yes()
        pump()
        check("archive closes the task", not panel.shown() and room_read.room(vault, rel).status == "archived"
              and rel not in view._mvp_panel.rows)
        root.destroy()
    return 0


def _ancestors(widget) -> list:
    out = []
    while widget is not None:
        out.append(widget)
        widget = widget.master
    return out


def _raise(exc):
    def opener(*_args):
        raise exc
    return opener


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "probe":
        raise SystemExit(probe())
    unittest.main()
