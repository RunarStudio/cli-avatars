"""T2716: the detail panel's «Datos» tab: the task's text, links, tables, images and files, in its room's resources/.

Pegar (or Ctrl+V outside a text field) adds what the clipboard holds; the box adds typed or pasted text, a link or
a table; Archivo… and a drop from Explorer copy files in. A click on an item opens it under the list: text and
links edit in place, a table as a grid of cells, an image as a picture; its name, Abrir and Borrar (a second click
confirms) sit above it. File logic lives in ``vault.task_data``.
"""

from __future__ import annotations

import time
import tkinter as tk
import webbrowser

from chat_context import attach as attach_mod
from vault import store, task_data

BG, ROW, EDGE, PICK, NEW = "#141018", "#1c1726", "#3a3348", "#2a2438", "#3a3020"
INK, DIM, GOLD, WARN = "#e8e6f4", "#9a98b8", "#ffcf4a", "#ff9a7a"
KIND_INK = {"text": "#e8e6f4", "link": "#88e4fc", "table": "#8fbfa0", "image": "#ffcf4a", "file": "#dea6ff"}
KIND_WORD = {"text": "Texto", "link": "Enlace", "table": "Tabla", "image": "Imagen", "file": "Archivo"}
ICONS = {
    "text": ("#####...", "#...##..", "#.#.#.#.", "#...####", "#.####.#", "#......#", "#.####.#", "########"),
    "link": ("###.####", "#.....##", "#....#.#", "#...#..#", "#..#....", "#......#", "#......#", "########"),
    "table": ("########", "#..#...#", "########", "#..#...#", "########", "#..#...#", "#..#...#", "########"),
    "image": ("########", "#....###", "#....###", "#..#...#", "#.###..#", "#######.", "########", "........"),
    "file": ("#####...", "#...##..", "#...#.#.", "#...####", "#......#", "#......#", "#......#", "########"),
}
SHOWN = 200
CONFIRM_MS = 4000


def icon(parent, kind: str, bg: str = BG) -> tk.Canvas:
    """The item's type as an 8x8 pixel glyph at 2x, drawn in code."""
    canvas = tk.Canvas(parent, width=16, height=16, bg=bg, highlightthickness=0, bd=0)
    for y, line in enumerate(ICONS.get(kind, ICONS["file"])):
        for x, px in enumerate(line):
            if px == "#":
                canvas.create_rectangle(x * 2, y * 2, x * 2 + 2, y * 2 + 2, fill=KIND_INK[kind], outline="")
    return canvas


class DataPane:
    """``say(text, color)`` reports to the panel's status line; ``config()`` is the app's config."""

    def __init__(self, parent, say, config, button, shown):
        self.frame, self._say, self._config, self._shown = parent, say, config, shown
        self.room = None
        self.sel: str | None = None
        self.stamp = None
        self.rows: dict[str, tk.Frame] = {}
        self.cells: list[list[tk.Entry]] = []
        self._table: list[list[str]] | None = None
        self.text: tk.Text | None = None
        self._confirm = None
        add = tk.Frame(parent, bg=BG)
        add.pack(fill="x", pady=(8, 0))
        hint = tk.Label(add, text="Pega o escribe texto, un enlace o una tabla (copiada de Excel o Sheets)", bg=BG,
                        fg=DIM, font="DungeonText", anchor="w", justify="left")
        hint.pack(fill="x")
        hint.bind("<Configure>", lambda e: hint.config(wraplength=max(120, e.width - 4)))
        self.box = _text(add, height=1)
        self.box.pack(fill="x", pady=(2, 4))
        bar = tk.Frame(add, bg=BG)
        bar.pack(fill="x")
        button(bar, "Pegar  Ctrl+V", self.paste).pack(side="left")
        button(bar, "Archivo…", self.pick).pack(side="left", padx=(6, 0))
        button(bar, "Añadir", self.add_box).pack(side="right")
        self.editor = tk.Frame(parent, bg=BG)
        head = tk.Frame(self.editor, bg=BG)
        head.pack(fill="x", pady=(6, 4))
        self.kind_icon = tk.Frame(head, bg=BG)
        self.kind_icon.pack(side="left", padx=(0, 6))
        self.name = tk.Entry(head, bg=ROW, fg=INK, insertbackground=INK, relief="flat", font="DungeonText",
                             highlightthickness=1, highlightbackground=EDGE, width=8)
        self.name.bind("<Return>", lambda _e: self.rename())
        self.delete_btn = button(head, "Borrar", self.delete)
        self.delete_btn.pack(side="right", padx=(6, 0))
        self.open_btn = button(head, "Abrir", self.open)
        self.open_btn.pack(side="right", padx=(6, 0))
        self.save_btn = button(head, "Guardar", self.save)
        self.save_btn.pack(side="right", padx=(6, 0))
        button(head, "Renombrar", self.rename).pack(side="right", padx=(6, 0))
        self.name.pack(side="left", fill="x", expand=True)
        self.body = tk.Frame(self.editor, bg=BG, height=150)
        self.body.pack(fill="both", expand=True)
        self.body.pack_propagate(False)
        wrap = self._wrap = tk.Frame(parent, bg=BG)
        wrap.pack(fill="both", expand=True, pady=(8, 0))
        self.list = tk.Canvas(wrap, bg=BG, highlightthickness=1, highlightbackground=EDGE, bd=0, height=110)
        bar_y = _bar(wrap, "vertical", self.list.yview)
        self.list.configure(yscrollcommand=bar_y.set)
        bar_y.pack(side="right", fill="y")
        self.list.pack(side="left", fill="both", expand=True)
        self.inner = tk.Frame(self.list, bg=BG)
        self._window = self.list.create_window(0, 0, window=self.inner, anchor="nw")
        self.inner.bind("<Configure>", lambda _e: self.list.configure(scrollregion=self.list.bbox("all")))
        self.list.bind("<Configure>", lambda e: self.list.itemconfigure(self._window, width=e.width))
        _wheel(self.list, self.list)
        top = parent.winfo_toplevel()
        for key in ("<Control-v>", "<Control-V>"):
            top.bind(key, self._key_paste, add="+")
        from cli_avatars.app import win_drop

        win_drop.install(parent, self._dropped)

    def limit(self) -> int:
        return attach_mod.limit(self._config())

    def show(self, room) -> None:
        self.flush()
        self.room, self.sel = room, None
        self.refresh()

    def count(self) -> int:
        return len(task_data.items(self.room)) if self.room is not None else 0

    def refresh(self, select: str | None = None, fresh: bool = False) -> None:
        for child in self.inner.winfo_children():
            child.destroy()
        self.rows = {}
        found = task_data.items(self.room) if self.room is not None else []
        if not found:
            tk.Label(self.inner, text="Sin datos todavía: pega un texto, un enlace, una tabla o una imagen, o añade "
                                      "un archivo. Las IAs los leen al despertar.", bg=BG, fg=DIM, font="DungeonText",
                     anchor="w", justify="left", wraplength=460).pack(fill="x", padx=8, pady=8)
        for item in found[:SHOWN]:
            self._row(item)
        names = {item.name for item in found}
        self.select(select if select in names else self.sel if self.sel in names else None)
        if fresh and select in self.rows:
            self._flash(self.rows[select])
        self.frame.event_generate("<<DataChanged>>")

    def _row(self, item: task_data.Item) -> None:
        row = tk.Frame(self.inner, bg=BG, cursor="hand2")
        row.pack(fill="x", padx=2, pady=1)
        when = time.strftime("%d/%m %H:%M", time.localtime(item.mtime))
        size = "" if item.kind == "link" else attach_mod.size_label(item.size)
        meta = " · ".join(x for x in (KIND_WORD[item.kind], size, when) if x)
        parts = [icon(row, item.kind), tk.Label(row, text=item.title, bg=BG, fg=INK, font="DungeonText", anchor="w"),
                 tk.Label(row, text=meta, bg=BG, fg=DIM, font="DungeonText", anchor="e")]
        parts[0].pack(side="left", padx=(6, 8), pady=4)
        parts[2].pack(side="right", padx=(8, 8))
        parts[1].pack(side="left", fill="x", expand=True)
        for widget in (row, *parts):
            widget.bind("<Button-1>", lambda _e, n=item.name: self.select(n))
            widget.bind("<Double-Button-1>", lambda _e, n=item.name: self.open(n))
            _wheel(widget, self.list)
        self.rows[item.name] = row

    def _paint(self, row: tk.Frame, bg: str) -> None:
        for widget in (row, *row.winfo_children()):
            widget.configure(bg=bg)

    def _flash(self, row: tk.Frame) -> None:
        """A new item lights up for a moment."""
        self._paint(row, NEW)
        row.after(900, lambda: row.winfo_exists() and self._paint(row, PICK if self._picked(row) else BG))

    def _picked(self, row: tk.Frame) -> bool:
        return self.sel is not None and self.rows.get(self.sel) is row

    def item(self, name: str | None = None) -> task_data.Item | None:
        name = name or self.sel
        return next((i for i in task_data.items(self.room) if i.name == name), None) if self.room else None

    def select(self, name: str | None) -> None:
        if name != self.sel:
            self.flush()
        self.sel = name
        for key, row in self.rows.items():
            self._paint(row, PICK if key == name else BG)
        for child in self.body.winfo_children() + self.kind_icon.winfo_children():
            child.destroy()
        self.cells, self._table, self.stamp, self.text = [], None, None, None
        item = self.item(name) if name else None
        if item is None:
            self.sel = None
            self.editor.pack_forget()
            return
        self.editor.pack(side="bottom", fill="both", expand=True, before=self._wrap)
        icon(self.kind_icon, item.kind).pack()
        self.name.delete(0, "end")
        self.name.insert(0, task_data.stem(item.name))
        self._disarm()
        self.open_btn.configure(state="normal" if item.kind == "link" or task_data.can_open(item.name) else "disabled")
        if item.kind == "table":
            self._grid(item)
        elif item.kind == "image":
            self._picture(item)
        elif task_data.editable(item.name):
            self.text, self.stamp = _text(self.body), None
            self.text.pack(fill="both", expand=True)
            try:
                content, self.stamp = task_data.read_text(self.room, item.name)
            except (OSError, attach_mod.Rejected):
                content = ""
            self.text.insert("1.0", content)
            self.text.edit_modified(False)
        else:
            tk.Label(self.body, text=f"{item.name} · {attach_mod.size_label(item.size)}\nAbrir lo muestra con su "
                                     "programa.", bg=BG, fg=DIM, font="DungeonText", justify="left",
                     anchor="nw").pack(fill="both", expand=True)
        self.save_btn.configure(state="normal" if self.text is not None or self._table is not None else "disabled")

    def _grid(self, item: task_data.Item) -> None:
        try:
            rows = task_data.read_table(self.room, item.name)
        except (OSError, attach_mod.Rejected):
            rows = []
        shown, cut = task_data.grid(rows)
        self._table = None if cut else shown
        if cut:
            tk.Label(self.body, text=f"Tabla grande: se ven {task_data.GRID_ROWS} filas y {task_data.GRID_COLS} "
                                     "columnas; Abrir para editarla entera.", bg=BG, fg=WARN, font="DungeonText",
                     anchor="w").pack(fill="x")
        holder = tk.Canvas(self.body, bg=BG, highlightthickness=0, bd=0)
        sx, sy = _bar(self.body, "horizontal", holder.xview), _bar(self.body, "vertical", holder.yview)
        holder.configure(xscrollcommand=sx.set, yscrollcommand=sy.set)
        sx.pack(side="bottom", fill="x")
        sy.pack(side="right", fill="y")
        holder.pack(fill="both", expand=True)
        cells = tk.Frame(holder, bg=EDGE)
        holder.create_window(0, 0, window=cells, anchor="nw")
        cells.bind("<Configure>", lambda _e: holder.configure(scrollregion=holder.bbox("all")))
        for r, values in enumerate(shown):
            line = []
            for c, value in enumerate(values):
                cell = tk.Entry(cells, width=12, bg=PICK if r == 0 else ROW, fg=GOLD if r == 0 else INK,
                                insertbackground=INK, relief="flat", font="DungeonText", bd=2,
                                readonlybackground=ROW, highlightthickness=0)
                cell.insert(0, value)
                if cut:
                    cell.configure(state="readonly")
                cell.grid(row=r, column=c, padx=(0, 1), pady=(0, 1), sticky="nsew")
                line.append(cell)
            self.cells.append(line)
        _wheel(holder, holder)

    def _picture(self, item: task_data.Item) -> None:
        from PIL import Image, ImageTk

        try:
            with Image.open(task_data.path(self.room, item.name)) as img:
                img.thumbnail((480, 160))
                photo = ImageTk.PhotoImage(img.convert("RGBA"))
        except (OSError, ValueError, attach_mod.Rejected):
            photo = None
        label = tk.Label(self.body, bg=BG, image=photo, text="" if photo else "No se puede mostrar.", fg=DIM)
        label.image = photo
        label.pack(anchor="w")

    def dirty(self) -> bool:
        if self.text is not None:
            return bool(self.text.edit_modified())
        return self._table is not None and self._cells() != self._table

    def _cells(self) -> list[list[str]]:
        return [[cell.get() for cell in line] for line in self.cells]

    def flush(self) -> None:
        """Save an edited item before the pane shows another one."""
        if self.sel and self.room is not None and self.dirty():
            self.save()

    def save(self) -> None:
        if not self.sel:
            return
        try:
            if self.text is not None:
                self.stamp = task_data.save_text(self.room, self.sel, self.text.get("1.0", "end-1c"), self.stamp,
                                                 self.limit())
                self.text.edit_modified(False)
            elif self._table is not None:
                self._table = self._cells()
                task_data.save_table(self.room, self.sel, self._table, self.limit())
            else:
                return
        except store.Changed:
            self._say(f"{self.sel} cambió en disco: no se guardó. Vuelve a abrirlo.", WARN)
            return
        except (OSError, attach_mod.Rejected) as exc:
            self._say(f"No se guardó: {exc}", WARN)
            return
        self._say(f"Guardado: {self.sel} · {time.strftime('%H:%M')}")

    def rename(self) -> None:
        if not self.sel or self.name.get().strip() == task_data.stem(self.sel):
            return
        self.flush()
        try:
            new = task_data.rename(self.room, self.sel, self.name.get())
        except (OSError, attach_mod.Rejected) as exc:
            self._say(f"No se renombró: {exc}", WARN)
            return
        self.sel = None
        self.refresh(select=new)
        self._say(f"Renombrado: {new}")

    def open(self, name: str | None = None) -> None:
        item = self.item(name)
        if item is None:
            return
        if item.kind == "link" and item.url:
            webbrowser.open(item.url)
        elif task_data.can_open(item.name):
            webbrowser.open(task_data.path(self.room, item.name).resolve().as_uri())
        else:
            self._say("Este tipo se ve aquí, no se abre fuera.", WARN)

    def delete(self) -> None:
        if not self.sel:
            return
        if self._confirm is None:
            self.delete_btn.configure(text="¿Borrar? Otra vez", fg=WARN)
            self._confirm = self.delete_btn.after(CONFIRM_MS, self._disarm)
            return
        self._disarm()
        name = self.sel
        try:
            task_data.delete(self.room, name)
        except (OSError, attach_mod.Rejected) as exc:
            self._say(f"No se borró: {exc}", WARN)
            return
        self.sel, self.text, self._table = None, None, None
        self.refresh()
        self._say(f"Borrado: {name}")

    def _disarm(self) -> None:
        if self._confirm is not None:
            self.delete_btn.after_cancel(self._confirm)
            self._confirm = None
        self.delete_btn.configure(text="Borrar", fg=INK)

    def add(self, kind: str, value) -> None:
        if self.room is None:
            return
        if kind == "empty":
            self._say("No hay nada que pegar.", WARN)
            return
        try:
            found = task_data.add(self.room, kind, value, self.limit())
        except attach_mod.Rejected as exc:
            self._say(str(exc), WARN)
            return
        except (OSError, ValueError) as exc:
            self._say(f"No se añadió: {exc}", WARN)
            return
        if not found:
            return
        last = found[-1]
        self.refresh(select=last.name, fresh=True)
        word = KIND_WORD.get(task_data.kind_of(last.name), "Archivo").lower()
        self._say(f"Añadido ({word}): {last.name}" if last.new else f"Ya estaba: {last.name}")

    def add_box(self) -> None:
        text = self.box.get("1.0", "end-1c")
        if text.strip():
            self.box.delete("1.0", "end")
            self.add(*task_data.classify(text))

    def paste(self) -> None:
        try:
            text = self.frame.clipboard_get()
        except tk.TclError:
            text = None
        try:
            from PIL import ImageGrab

            grabbed = ImageGrab.grabclipboard()
        except Exception:  # noqa: BLE001  # no image tool on this desktop: text only
            grabbed = None
        self.add(*task_data.from_clipboard(text, grabbed))

    def pick(self) -> None:
        from tkinter import filedialog

        kinds = " ".join(f"*{t}" for t in sorted(attach_mod.TYPES))
        paths = filedialog.askopenfilenames(parent=self.frame, title="Añadir a la tarea",
                                            filetypes=[("Texto, datos, imágenes, PDF", kinds)])
        if paths:
            self.add("files", list(paths))

    def _key_paste(self, _event=None):
        focus = self.frame.focus_get()
        if not self._shown() or isinstance(focus, (tk.Entry, tk.Text)):
            return None
        self.paste()
        return "break"

    def _dropped(self, paths: list[str], x: int, y: int) -> bool:
        """A drop from Explorer on the panel while «Datos» is shown."""
        f = self.frame
        try:
            inside = f.winfo_rootx() <= x < f.winfo_rootx() + f.winfo_width() \
                and f.winfo_rooty() <= y < f.winfo_rooty() + f.winfo_height()
        except tk.TclError:
            return False
        if not inside or not self._shown():
            return False
        f.after_idle(lambda: self.add("files", paths))
        return True


def _text(parent, **extra) -> tk.Text:
    return tk.Text(parent, bg=ROW, fg=INK, relief="flat", wrap="word", font="DungeonText", padx=8, pady=6,
                   undo=True, insertbackground=INK, highlightthickness=1, highlightbackground=EDGE, **extra)


def _bar(parent, orient: str, command) -> tk.Scrollbar:
    return tk.Scrollbar(parent, orient=orient, command=command, bg=EDGE, activebackground=DIM, troughcolor=BG,
                        bd=0, highlightthickness=0, elementborderwidth=0, width=10)


def _wheel(widget, target: tk.Canvas) -> None:
    widget.bind("<MouseWheel>", lambda e: target.yview_scroll(-1 if e.delta > 0 else 1, "units"), add="+")
    widget.bind("<Button-4>", lambda _e: target.yview_scroll(-1, "units"), add="+")
    widget.bind("<Button-5>", lambda _e: target.yview_scroll(1, "units"), add="+")
