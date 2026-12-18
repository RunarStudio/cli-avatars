"""MVP.4: a task's detail panel, over the Dungeon in the single window (a placed frame: no new window, no grab).

A click on a task room or its row in the tasks column opens it: the task's data (``data_pane``), the task note to
edit, its closing checklist, related notes and the async exchange log with attachments, in a box that scrolls rather
than cut (``scroll_fit``); under it, always in view, the foot (``detail_foot``: the woken AI's live state, your reply,
the Wake row). Archivar (asked once) archives the task like the AI's ``task_archive``. ✕ or Esc closes it.
Autosave every ``ui.autosave_min`` minutes, and a flush before any Wake; a note changed on disk reloads, or with your
unsaved edit shows Reload and Overwrite. File logic lives in ``task_detail``, ``vault.task_note``,
``vault.exchange``, ``vault.task_data`` and ``wake_wire``.
"""

from __future__ import annotations

import time
import tkinter as tk
from pathlib import Path

from cli_avatars.app import agent_live, mvp_rooms, mvp_tasks, task_detail, wake_wire
from cli_avatars.app.data_pane import DataPane
from cli_avatars.app.detail_foot import ArchiveButton, Foot
from cli_avatars.app.detail_widgets import BAR, BG, DIM, EDGE, GOLD, INK, ROW, WARN
from cli_avatars.app.detail_widgets import button as _button
from cli_avatars.app.detail_widgets import clock as _clock
from cli_avatars.app.detail_widgets import entry as _entry
from cli_avatars.app.detail_widgets import struck as _struck
from cli_avatars.app.detail_widgets import text_box as _text
from cli_avatars.app.scroll_fit import FitScroll
from vault import exchange, store, task_links, task_note, task_state

KIND_INK = {"puntos": "#ffcf4a", "novedades": "#8fbfa0"}
WIDTH = 560
TICK_MS = 15_000
LIVE_MS, CLOCK_S = 2_000, 30
TABS = ("datos", "notas", "checklist", "intercambio")
ESC_TAG = "DetailPanelEsc"
SHOWN = 8


def click(app, x: float, y: float) -> bool:
    """A click on a task room in the single window opens its panel; False for any other click."""
    from cli_avatars.app import map_doors
    from cli_avatars.app.dungeon_panes import mvp_layout
    from cli_avatars.app.new_chat import room_at

    view = getattr(app, "dungeon", None)
    if view is None or not mvp_layout(view) or getattr(view, "_center", "dungeon") != "dungeon":
        return False
    name = map_doors.title_at(app, x, y) or room_at(app, int(x), int(y))
    if not name:
        return False
    root = mvp_tasks.mvp_vault_root(getattr(app, "config", None), mvp_tasks.data_dir(app))
    rel = mvp_rooms.rel_of(root, name)
    if not rel:
        return False
    open_task(view, root, rel)
    return True


def open_task(view, root: Path, rel: str) -> "DetailPanel":
    panel = getattr(view, "_detail", None)
    if panel is None:
        panel = view._detail = DetailPanel(view)
    panel.show(root, rel)
    column = getattr(view, "_mvp_panel", None)
    if column is not None and rel in getattr(column, "rows", {}):
        column.select(rel)
    return panel


class DetailPanel:
    def __init__(self, view):
        self.view, self.app = view, view.app
        self.links = wake_wire.Links()
        self.draft: task_detail.Draft | None = None
        self.rel, self.title, self.room = "", "", None
        self._job = self._live_job = None
        self._seen, self._seen_at = None, 0.0
        self.root = None
        self._filling = False
        self._strike = None
        self.frame = tk.Frame(view.scene.master, bg=BG, highlightthickness=1, highlightbackground=EDGE)
        self.box = FitScroll(self.frame, BG, EDGE)
        self.foot = Foot(self.frame, self._wake, int(wake_wire.window_s(getattr(self.app, "config", None)) // 60),
                         self._answer)
        self.foot.frame.pack(side="bottom", fill="x", before=self.box.canvas)
        self.wake = self.foot.wake
        top = self.box.inner
        head = tk.Frame(top, bg=BAR)
        head.pack(fill="x")
        self.kicker = tk.Label(head, text="", bg=BAR, fg=DIM, font="DungeonText", anchor="w")
        self.kicker.pack(fill="x", padx=12, pady=(8, 0))
        line = tk.Frame(head, bg=BAR)
        line.pack(fill="x", padx=12, pady=(0, 8))
        self.heading = tk.Label(line, text="", bg=BAR, fg=GOLD, font="DungeonTitle", anchor="w", justify="left")
        self.heading.pack(side="left", fill="x", expand=True)
        _button(line, "✕", self.close).pack(side="right")
        self.archive = ArchiveButton(line, self._archive)
        self.archive.frame.pack(side="right", padx=(0, 6))
        self.status = tk.Label(top, text="", bg=BG, fg=DIM, font="DungeonText", anchor="w", justify="left")
        self.status.pack(fill="x", padx=12)
        self.conflict = tk.Frame(top, bg=BG)
        _button(self.conflict, "Reload", self._reload).pack(side="left", padx=(12, 4))
        _button(self.conflict, "Overwrite", self._overwrite).pack(side="left")
        tabs = tk.Frame(top, bg=BG)
        tabs.pack(fill="x", padx=12, pady=(8, 0))
        self.tabs: dict[str, tuple[tk.Label, tk.Frame]] = {}
        self.tab = "datos"
        body = tk.Frame(top, bg=BG)
        body.pack(fill="both", expand=True, padx=12, pady=(0, 10))
        for key in TABS:
            label = tk.Label(tabs, text="", bg=BG, fg=DIM, font="DungeonTitle", padx=10, pady=4, cursor="hand2")
            label.pack(side="left")
            label.bind("<Button-1>", lambda _e, k=key: self.show_tab(k))
            self.tabs[key] = (label, tk.Frame(body, bg=BG))
        tk.Frame(top, bg=EDGE, height=1).place(in_=tabs, relx=0, rely=1.0, relwidth=1.0, y=-1)
        self.data = DataPane(self.tabs["datos"][1], self._say, lambda: getattr(self.app, "config", None), _button,
                             lambda: self.shown() and self.tab == "datos")
        self.tabs["datos"][1].bind("<<DataChanged>>", lambda _e: self._counts())
        notes = self.tabs["notas"][1]
        related = tk.Frame(notes, bg=BG)
        related.pack(side="bottom", fill="x", pady=(6, 0))
        self.related = _entry(related, "Título de la nota…")
        self.related.pack(side="left", fill="x", expand=True)
        _button(related, "Nueva nota relacionada", self._add_related).pack(side="left", padx=(6, 0))
        _button(related, "Guardar", self._save).pack(side="left", padx=(6, 0))
        self.text = _text(notes, height=6, undo=True, insertbackground=INK)
        self.text.pack(fill="both", expand=True, pady=(8, 0))
        self.text.bind("<<Modified>>", self._modified)
        checks = self.tabs["checklist"][1]
        add = tk.Frame(checks, bg=BG)
        add.pack(side="bottom", fill="x", pady=(6, 0))
        self.item = _entry(add, "Nuevo elemento del checklist…")
        self.item.pack(side="left", fill="x", expand=True)
        self.item.bind("<Return>", lambda _e: self._add_item())
        _button(add, "Añadir", self._add_item).pack(side="left", padx=(6, 0))
        self.checks = tk.Frame(checks, bg=BG)
        self.checks.pack(fill="both", expand=True, pady=(10, 0))
        log = self.tabs["intercambio"][1]
        say = tk.Frame(log, bg=BG)
        say.pack(side="bottom", fill="x", pady=(4, 0))
        self.say = _entry(say, "Un punto para la próxima sesión…")
        self.say.pack(side="left", fill="x", expand=True)
        self.say.bind("<Return>", lambda _e: self._add_entry())
        _button(say, "Añadir", self._add_entry).pack(side="left", padx=(6, 0))
        kinds = tk.Frame(log, bg=BG)
        kinds.pack(side="bottom", fill="x", pady=(6, 0))
        self.kind = tk.StringVar(value="puntos")
        for kind in exchange.KINDS:
            tk.Radiobutton(kinds, text=kind.capitalize(), value=kind, variable=self.kind, bg=BG, fg=KIND_INK[kind],
                           selectcolor=ROW, activebackground=BG, activeforeground=INK, font="DungeonText",
                           highlightthickness=0, bd=0).pack(side="left", padx=(0, 10))
        _button(kinds, "Adjuntar…", self._attach).pack(side="right")
        self.log = _text(log, height=5, state="disabled", cursor="arrow")
        self.log.pack(fill="both", expand=True, pady=(8, 0))
        for kind, color in KIND_INK.items():
            self.log.tag_configure(kind, foreground=color)
        self.log.tag_configure("at", foreground=DIM)
        self.show_tab("datos")
        self.app.root.bind("<Escape>", self._escape, add="+")
        self.frame.bind_class(ESC_TAG, "<Escape>", self._escape)
        _tag(self.frame)
        self.box.wheel_on(self.frame)

    def show_tab(self, key: str) -> None:
        self.tab = key
        for name, (label, frame) in self.tabs.items():
            on = name == key
            label.config(fg=GOLD if on else DIM, bg=ROW if on else BG)
            if on and not frame.winfo_manager():
                frame.pack(fill="both", expand=True)
            elif not on and frame.winfo_manager():
                frame.pack_forget()

    def _counts(self) -> None:
        items = getattr(self, "_items", None) or []
        done = sum(1 for d, _l in items if d)
        words = {"datos": f"Datos  {self.data.count()}", "notas": "Notas",
                 "checklist": f"Checklist  {done}/{len(items)}",
                 "intercambio": f"Intercambio  {len(exchange.entries(self.room, 99)) if self.room else 0}"}
        for key, (label, _frame) in self.tabs.items():
            label.config(text=words[key])

    def shown(self) -> bool:
        try:
            return bool(self.frame.winfo_ismapped())
        except tk.TclError:
            return False

    def show(self, root: Path, rel: str) -> None:
        if self.draft is not None and rel != self.rel:
            self._flush("Guardado")
        task = next((t for t in mvp_tasks.load_tasks(root) if t.rel == rel), None)
        note = task_note.note_path(root, rel)
        if self.links.root != Path(root):
            self.links = wake_wire.Links(root)
        self.root, self.rel, self.room = Path(root), rel, task_note.room_dir(note)
        self.title = mvp_tasks.preview(task)["title"] if task is not None else note.stem
        self.kicker.config(text=" · ".join(x for x in (mvp_tasks.badge(task) if task else "", rel) if x))
        self.heading.config(text=self.title)
        self.draft = task_detail.Draft(note, task_detail.autosave_s(getattr(self.app, "config", None)))
        self._fill_text(self.draft.text)
        self.data.show(self.room)
        self._render_checks()
        self._render_log()
        self._say(wake_wire.linked(self.links, rel, time.time(), wake_wire.window_s(getattr(self.app, "config", None))))
        self.frame.place(in_=self.view.scene, relx=1.0, x=-10, y=10, anchor="ne", relheight=1.0, height=-20,
                         width=self._width())
        self.frame.lift()
        self.archive.reset()
        self._schedule()
        self._seen = None
        self._live()

    def _width(self) -> int:
        """``WIDTH`` at 100 % DPI, wider with the fonts (the tabs read whole at 150 %), never past the map."""
        zoom = max(1.0, float(self.frame.tk.call("tk", "scaling")) * 72 / 96)
        return max(420, min(int(WIDTH * zoom), self.view.scene.winfo_width() - 40))

    def close(self) -> None:
        self.data.flush()
        if self.draft is not None:
            self._flush("Guardado")
        for job in (self._job, self._live_job):
            if job is not None:
                self.frame.after_cancel(job)
        self._job = self._live_job = None
        self.foot.show(None, time.time())
        self.frame.place_forget()

    def _escape(self, _event=None):
        if self.shown():
            self.close()
            return "break"
        return None

    def _schedule(self) -> None:
        if self._job is not None:
            self.frame.after_cancel(self._job)
        self._job = self.frame.after(TICK_MS, self._autosave)

    def _autosave(self) -> None:
        self._job = None
        if self.draft is None or not self.shown():
            return
        self._sync()
        result = self.draft.tick()
        if result == task_detail.CLEAN and not self.draft.dirty:
            result = self.draft.flush()
        self._report(result, "Autoguardado")
        self._schedule()

    def _live(self) -> None:
        """Every ``LIVE_MS`` while shown: a change to the exchange, the note, the links or the room's data (an MCP
        verb, the handover's file fallback) redraws the log, reloads an unedited note, the tasks column and the AI's
        state at the foot."""
        self._live_job = None
        if self.room is None or self.frame.winfo_manager() != "place":
            return
        now = time.time()
        seen = (store.mark(exchange.path(self.room)), store.mark(self.draft.path), task_links.stamp(self.root),
                store.mark(self.room / "resources"), store.mark(self.room))
        if seen != self._seen or now - self._seen_at >= CLOCK_S:
            if self._seen is not None and seen != self._seen:
                self._render_log()
                if not self.draft.dirty and self.draft.flush() == task_detail.RELOADED:
                    self._fill_text(self.draft.text)
                    self._render_checks()
                from cli_avatars.app import mvp_panel

                mvp_panel.refresh(self.view)
            self._seen, self._seen_at = seen, now
            self.foot.show(agent_live.read(self.root, self.rel, self.room, now), now)
        self._live_job = self.frame.after(LIVE_MS, self._live)

    def _answer(self, text: str) -> bool:
        """Your reply from the foot or the Intercambio tab: a «puntos» entry; an AI on the task gets the turn back."""
        try:
            back = task_state.answer(self.root, self.rel, self.room, text)
        except (OSError, ValueError, store.Changed) as exc:
            self._say(f"No se guardó la respuesta: {exc}", WARN)
            return False
        self._render_log()
        live = agent_live.read(self.root, self.rel, self.room, time.time())
        self._say(f"Respuesta enviada a {live.who} · {_clock()}" if back and live else f"Guardado · {_clock()}")
        self._seen = None
        self._live()
        return True

    def _archive(self) -> None:
        """Archivar, confirmed: the task closes the way the AI's ``task_archive`` closes it, and the panel with it."""
        self.data.flush()
        if self._flush("Guardado") == task_detail.CONFLICT:
            return
        try:
            task_state.archive(self.root, self.rel, title=self.title)
        except (OSError, ValueError, store.Changed) as exc:
            self._say(f"No se archivó: {exc}", WARN)
            return
        self.draft.reload()
        self.close()
        from cli_avatars.app import mvp_panel

        mvp_panel.refresh(self.view)

    def _sync(self) -> None:
        if self.draft is not None:
            self.draft.edit(self._full())

    def _full(self) -> str:
        """The note as it will be saved: the frontmatter kept as read, then the editor's body."""
        return task_note.split(self.draft.text)[0] + self.text.get("1.0", "end-1c")

    def _flush(self, said: str) -> str:
        self._sync()
        result = self.draft.flush()
        self._report(result, said)
        return result

    def _report(self, result: str, said: str) -> None:
        if result == task_detail.SAVED:
            self._say(f"{said} · {_clock()}")
        elif result == task_detail.RELOADED:
            self._fill_text(self.draft.text)
            self._render_checks()
            self._say("La nota cambió en disco: recargada.")
        if result == task_detail.CONFLICT:
            self._say("La nota cambió en disco y tienes cambios sin guardar: Reload (descarta los tuyos) u "
                      "Overwrite (guarda los tuyos).", WARN)
            if not self.conflict.winfo_manager():
                self.conflict.pack(fill="x", after=self.status, pady=(2, 0))
        elif self.conflict.winfo_manager():
            self.conflict.pack_forget()

    def _say(self, text: str, color: str = DIM) -> None:
        self.status.config(text=text, fg=color)

    def _save(self) -> None:
        self._flush("Guardado")

    def _reload(self) -> None:
        self.draft.reload()
        self._fill_text(self.draft.text)
        self._render_checks()
        self._report(task_detail.CLEAN, "")
        self._say("Recargada desde el disco.")

    def _overwrite(self) -> None:
        self._sync()
        self._report(self.draft.overwrite(), "Guardado")

    def _fill_text(self, text: str) -> None:
        self._filling = True
        self.text.delete("1.0", "end")
        self.text.insert("1.0", task_note.split(text)[1])
        self.text.edit_modified(False)
        self.text.edit_reset()
        self._filling = False

    def _modified(self, _event=None) -> None:
        if self._filling or not self.text.edit_modified():
            return
        self.text.edit_modified(False)
        self._sync()
        if self.draft.dirty and not self.draft.conflict:
            self._say("Sin guardar")
        self._render_checks()

    def _set_text(self, text: str) -> None:
        self._fill_text(text)
        self.draft.edit(text)
        self._say("Sin guardar")
        self._render_checks()

    def _render_checks(self) -> None:
        items = task_note.checklist(self._full())
        if items == getattr(self, "_items", None) and self.checks.winfo_children():
            return
        self._items = items
        for child in self.checks.winfo_children():
            child.destroy()
        if not items:
            tk.Label(self.checks, text="—", bg=BG, fg=DIM, font="DungeonText", anchor="w").pack(fill="x")
        for i, (done, label) in enumerate(items):
            row = tk.Frame(self.checks, bg=BG, cursor="hand2")
            row.pack(fill="x", pady=1)
            box = tk.Canvas(row, width=16, height=16, bg=BG, highlightthickness=0, bd=0)
            box.create_rectangle(1, 1, 14, 14, outline=GOLD if done else DIM, width=2)
            if done:
                box.create_rectangle(5, 5, 10, 10, fill=GOLD, outline=GOLD)
            box.pack(side="left", padx=(2, 8))
            if done and self._strike is None:
                self._strike = _struck()
            font = self._strike if done else "DungeonText"
            text = tk.Label(row, text=label, bg=BG, fg=DIM if done else INK, font=font, anchor="w")
            text.pack(side="left", fill="x", expand=True)
            for widget in (row, box, text):
                widget.bind("<Button-1>", lambda _e, n=i: self._toggle(n))
        self._counts()

    def _toggle(self, index: int) -> None:
        self._set_text(task_note.toggle(self._full(), index))

    def _add_item(self) -> None:
        label = self.item.get().strip()
        if label:
            self.item.delete(0, "end")
            self._set_text(task_note.add_item(self._full(), label))

    def _add_related(self) -> None:
        title = self.related.get().strip()
        if not title:
            self._say("Escribe el título de la nota relacionada.", WARN)
            return
        try:
            text, made = task_note.add_related(self.draft.path, self._full(), title)
        except (OSError, ValueError, store.Changed) as exc:
            self._say(f"No se pudo crear la nota: {exc}", WARN)
            return
        self.related.delete(0, "end")
        self._set_text(text)
        self._flush(f"Nota creada: {made.name}")

    def _render_log(self) -> None:
        self.log.config(state="normal")
        self.log.delete("1.0", "end")
        rows = exchange.entries(self.room, SHOWN)
        if not rows:
            self.log.insert("end", "Sin entradas todavía: añade puntos para la próxima sesión.", "at")
        for row in rows:
            self.log.insert("end", f"{row['at']}  ", "at")
            self.log.insert("end", row["kind"], row["kind"] if row["kind"] in KIND_INK else "at")
            self.log.insert("end", f"\n{row['text']}\n\n")
        self.log.config(state="disabled")
        self.log.see("end")
        self._counts()

    def _add_entry(self) -> None:
        text = self.say.get().strip()
        if not text:
            return
        if self.kind.get() == "puntos":
            if self._answer(text):
                self.say.delete(0, "end")
            return
        try:
            exchange.add(self.room, self.kind.get(), text)
        except (OSError, ValueError, store.Changed) as exc:
            self._say(f"No se guardó la entrada: {exc}", WARN)
            return
        self.say.delete(0, "end")
        self._render_log()

    def _attach(self) -> None:
        from tkinter import filedialog

        from chat_context import attach as attach_mod

        source = filedialog.askopenfilename(parent=self.frame, title="Adjuntar a la tarea")
        if not source:
            return
        try:
            found = exchange.attach(self.room, source, self.kind.get(),
                                    attach_mod.limit(getattr(self.app, "config", None)))
        except attach_mod.Rejected as exc:
            self._say(str(exc), WARN)
            return
        except (OSError, store.Changed) as exc:
            self._say(f"No se adjuntó: {exc}", WARN)
            return
        self._say(f"Adjunto en {found.rel}")
        self._render_log()

    def _wake(self, cli: str, shift: bool) -> None:
        from chat_window import open_console

        out = wake_wire.wake(cli, rel=self.rel, title=self.title, note=self.draft.path, links=self.links,
                             shift=shift, window_s=wake_wire.window_s(getattr(self.app, "config", None)),
                             opener=open_console, flush=lambda: self._flush("Guardado"))
        if out.action == wake_wire.NONE:
            if self.draft.conflict:
                self._report(task_detail.CONFLICT, "")
            else:
                self._say(out.notice, WARN)
            return
        said = {wake_wire.RESUME: "sesión reanudada", wake_wire.NEW: "nueva sesión con handover",
                wake_wire.DISPATCH: "dispatch con handover"}.get(out.action, "")
        self._say(out.notice or f"{wake_wire.NAMES[cli]}: {said} · {_clock()}")
        self.wake.play(self.app, cli, out.action)


def _tag(widget) -> None:
    """Esc in any of the panel's fields closes it before the window's own Esc handling."""
    widget.bindtags((ESC_TAG, *widget.bindtags()))
    for child in widget.winfo_children():
        _tag(child)
