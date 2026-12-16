"""GROK-ORCH.1 Settings, Chat tab: the main orchestrator (Grok by default) and the bot bridge folder.

Both save into config.json and take effect at once: the next Summon, the throne room's lane and New chat's first CLI
follow the main orchestrator. A chat already running keeps going; nothing here stops or starts a process.
"""

from __future__ import annotations

import tkinter as tk

import text_fonts as fonts
from board.model import CHAT_CLIS
from cli_avatars.app import tiers
from cli_avatars.app.chat_clis import NAMES
from cli_avatars.app.config_file import save_config_with

BG, FG, SEL, OK = "#0d0d1a", "#aaccff", "#223366", "#44ff88"


def choose(app, cli: str) -> bool:
    """Switch the main orchestrator now and remember it. Running chats are left alone."""
    if cli not in CHAT_CLIS:
        return False
    config = dict(getattr(app, "config", None) or {})
    config["orchestrator"] = {**(config.get("orchestrator") if isinstance(config.get("orchestrator"), dict)
                                 else {}), "main": cli}
    app.config = config
    path = getattr(app, "_config_path", None)
    if path is not None:
        tiers.save_main(path, cli)
    pane = getattr(getattr(app, "_chat_window", None), "_room", None)
    if pane is not None:
        try:
            pane.refresh_clis()
        except tk.TclError:
            pass
    return True


def save_bridge(app, folder: str) -> None:
    """``bridge.dir``: empty for ``<data dir>/bridge``."""
    folder = folder.strip()
    config = dict(getattr(app, "config", None) or {})
    bridge = {k: v for k, v in (config.get("bridge") or {}).items() if k != "dir"} \
        if isinstance(config.get("bridge"), dict) else {}
    if folder:
        bridge["dir"] = folder
    config["bridge"] = bridge
    app.config = config

    def update(data: dict) -> dict:
        own = {k: v for k, v in (data.get("bridge") or {}).items() if k != "dir"} \
            if isinstance(data.get("bridge"), dict) else {}
        return {**data, "bridge": {**own, **({"dir": folder} if folder else {})}}

    save_config_with(getattr(app, "_config_path", None), update)


def mount(app, parent) -> dict:
    """The tab's rows; returns the widgets for probes."""
    font = fonts.face(9)
    tk.Label(parent, text="", bg=BG).pack(pady=2)
    tk.Label(parent, text="Main orchestrator", bg=BG, fg=FG, font=font, anchor="w").pack(fill="x", padx=12)
    row = tk.Frame(parent, bg=BG, pady=3)
    row.pack(fill="x", padx=12)
    var = tk.StringVar(parent, tiers.main_cli(getattr(app, "config", None)))
    chips = {}
    for cli in CHAT_CLIS:
        chip = tk.Radiobutton(row, text=NAMES[cli], value=cli, variable=var, indicatoron=0, bg=SEL, fg=FG,
                              selectcolor="#334477", activebackground="#334477", activeforeground="white", font=font,
                              relief="flat", bd=0, padx=10, pady=2, cursor="hand2",
                              command=lambda c=cli: _picked(app, c, note))
        chip.pack(side="left", padx=(0, 4))
        chips[cli] = chip
    note = tk.Label(parent, text=_says(app), bg=BG, fg="#8899bb", font=font, anchor="w", justify="left",
                    wraplength=520)
    note.pack(fill="x", padx=12, pady=(0, 8))
    tk.Label(parent, text="Bot bridge folder", bg=BG, fg=FG, font=font, anchor="w").pack(fill="x", padx=12)
    row = tk.Frame(parent, bg=BG, pady=3)
    row.pack(fill="x", padx=12)
    raw = (getattr(app, "config", None) or {}).get("bridge")
    entry = tk.Entry(row, bg=SEL, fg=FG, insertbackground=FG, font=font, relief="flat", width=10)
    entry.insert(0, raw.get("dir", "") if isinstance(raw, dict) and isinstance(raw.get("dir"), str) else "")
    entry.pack(side="left", fill="x", expand=True)
    save = tk.Button(row, text="Save", bg=SEL, fg=FG, activebackground="#334477", activeforeground="white", font=font,
                     relief="flat", padx=8, cursor="hand2")
    save.pack(side="left", padx=(6, 0))
    where = tk.Label(parent, text=_where(app), bg=BG, fg="#8899bb", font=font, anchor="w", justify="left",
                     wraplength=520)
    where.pack(fill="x", padx=12)
    for label in (note, where):
        label.bind("<Configure>", lambda e: e.widget.config(wraplength=max(120, e.width - 4)))

    def _save_folder():
        save_bridge(app, entry.get())
        where.config(text=_where(app))
        save.config(text="Saved", fg=OK)
        parent.after(1200, lambda: save.config(text="Save", fg=FG))

    save.config(command=_save_folder)
    files = _files_row(app, parent, font)
    return {"var": var, "chips": chips, "note": note, "entry": entry, "save": save, "where": where, **files,
            **_grok_row(app, parent, font)}


GROK_NOTE = ("Off by default: while the vault is on, nothing is ever sent to Grok. On: pick Grok or Claude on the "
             "Atelier's Run row, per chat. Grok there is read-only (sandbox read-only, no commands, no file edits); "
             "the same vault context goes to both.")


def save_grok(app, on: bool) -> None:
    """GROK-SECOND: ``vault.grok``, Grok as the Atelier's second backend; applies at once, starts nothing."""
    config = dict(getattr(app, "config", None) or {})
    config["vault"] = {**(config.get("vault") if isinstance(config.get("vault"), dict) else {}), "grok": bool(on)}
    app.config = config
    save_config_with(getattr(app, "_config_path", None), lambda data: {**data, "vault": {
        **(data.get("vault") if isinstance(data.get("vault"), dict) else {}), "grok": bool(on)}})
    pane = getattr(getattr(app, "_chat_window", None), "_room", None)
    if pane is not None:
        try:
            pane.refresh_clis()
        except tk.TclError:
            pass


def _grok_row(app, parent, font) -> dict:
    from vault import layout

    var = tk.BooleanVar(parent, layout.grok_from(getattr(app, "config", None)))
    box = tk.Checkbutton(parent, text="Grok in the Atelier (second backend)", variable=var, bg=BG, fg=FG,
                         selectcolor=SEL, activebackground=BG, activeforeground="white", font=font, anchor="w",
                         highlightthickness=0, command=lambda: save_grok(app, var.get()))
    box.pack(fill="x", padx=8, pady=(8, 0))
    note = tk.Label(parent, text=GROK_NOTE, bg=BG, fg="#8899bb", font=font, anchor="w", justify="left",
                    wraplength=520)
    note.pack(fill="x", padx=12)
    note.bind("<Configure>", lambda e: e.widget.config(wraplength=max(120, e.width - 4)))
    return {"grok_var": var, "grok_box": box, "grok_note": note}


INDEX_NOTE = ("Off by default. On: Copy context and What would be sent build the task's context from the room's "
              "index (TASK.md, chat, notes, decisions, resources), redacted and within budget. Nothing is sent by it.")


def save_index(app, on: bool) -> None:
    """CHAT-INDEX.1: ``chat.index``; applies at once to the open chat's buttons, starts nothing."""
    from cli_avatars.app import ctx_preview

    config = dict(getattr(app, "config", None) or {})
    config["chat"] = {**(config.get("chat") if isinstance(config.get("chat"), dict) else {}), "index": bool(on)}
    app.config = config
    save_config_with(getattr(app, "_config_path", None), lambda data: {**data, "chat": {
        **(data.get("chat") if isinstance(data.get("chat"), dict) else {}), "index": bool(on)}})
    pane = getattr(getattr(app, "_chat_window", None), "_room", None)
    if pane is not None:
        ctx_preview.sync(pane)
    if hasattr(pane, "refresh_flag"):
        pane.refresh_flag()


def index_row(app, parent) -> dict:
    """CHAT-INDEX.1: the flag, last on the Chat tab; returns the widgets for probes."""
    from chat_context import rooms

    font = fonts.face(9)

    var = tk.BooleanVar(parent, rooms.enabled(getattr(app, "config", None)))
    box = tk.Checkbutton(parent, text="Context index for task chats (beta)", variable=var, bg=BG, fg=FG,
                         selectcolor=SEL, activebackground=BG, activeforeground="white", font=font, anchor="w",
                         highlightthickness=0, command=lambda: save_index(app, var.get()))
    box.pack(fill="x", padx=8, pady=(8, 0))
    note = tk.Label(parent, text=INDEX_NOTE, bg=BG, fg="#8899bb", font=font, anchor="w", justify="left",
                    wraplength=520)
    note.pack(fill="x", padx=12)
    note.bind("<Configure>", lambda e: e.widget.config(wraplength=max(120, e.width - 4)))
    return {"index_var": var, "index_box": box, "index_note": note}


BUBBLES_NOTE = ("Off by default. On: a task chat shows bubbles (yours right, each CLI left in its colour, the time on "
                "each), the answer streams in its bubble with Stop, and a long chat loads in slices.")


def save_bubbles(app, on: bool) -> None:
    """CHAT-BUBBLES.2: ``chat.bubbles``; the open chat swaps its view at once, starts nothing."""
    config = dict(getattr(app, "config", None) or {})
    config["chat"] = {**(config.get("chat") if isinstance(config.get("chat"), dict) else {}), "bubbles": bool(on)}
    app.config = config
    save_config_with(getattr(app, "_config_path", None), lambda data: {**data, "chat": {
        **(data.get("chat") if isinstance(data.get("chat"), dict) else {}), "bubbles": bool(on)}})
    pane = getattr(getattr(app, "_chat_window", None), "_room", None)
    if hasattr(pane, "refresh_flag"):
        pane.refresh_flag()


def bubbles_row(app, parent) -> dict:
    """CHAT-BUBBLES.2: the flag, under the index one; returns the widgets for probes."""
    from cli_avatars.app.bubble_pane import enabled

    font = fonts.face(9)
    var = tk.BooleanVar(parent, enabled(getattr(app, "config", None)))
    box = tk.Checkbutton(parent, text="Chat bubbles in task chats (beta)", variable=var, bg=BG, fg=FG,
                         selectcolor=SEL, activebackground=BG, activeforeground="white", font=font, anchor="w",
                         highlightthickness=0, command=lambda: save_bubbles(app, var.get()))
    box.pack(fill="x", padx=8, pady=(8, 0))
    note = tk.Label(parent, text=BUBBLES_NOTE, bg=BG, fg="#8899bb", font=font, anchor="w", justify="left",
                    wraplength=520)
    note.pack(fill="x", padx=12)
    note.bind("<Configure>", lambda e: e.widget.config(wraplength=max(120, e.width - 4)))
    return {"bubbles_var": var, "bubbles_box": box, "bubbles_note": note}


def _files_row(app, parent, font) -> dict:
    """INSTALLDAY: Save chats and files in (``files.dir``), the folder new chats work and save in."""
    from cli_avatars.app import first_run

    tk.Label(parent, text="Save chats and files in", bg=BG, fg=FG, font=font, anchor="w").pack(fill="x", padx=12,
                                                                                            pady=(8, 0))
    row = tk.Frame(parent, bg=BG, pady=3)
    row.pack(fill="x", padx=12)
    entry = tk.Entry(row, bg=SEL, fg=FG, insertbackground=FG, font=font, relief="flat", width=10)
    entry.insert(0, str(first_run.save_dir(getattr(app, "config", None))))
    entry.pack(side="left", fill="x", expand=True)
    save = tk.Button(row, text="Save", bg=SEL, fg=FG, activebackground="#334477", activeforeground="white", font=font,
                     relief="flat", padx=8, cursor="hand2")
    save.pack(side="left", padx=(6, 0))

    def _save():
        why = first_run.store_save_dir(app, entry.get())
        save.config(text=why or "Saved", fg="#ff8866" if why else OK)
        parent.after(2400, lambda: save.config(text="Save", fg=FG))

    save.config(command=_save)
    return {"files_entry": entry, "files_save": save}


def _picked(app, cli: str, note) -> None:
    choose(app, cli)
    note.config(text=_says(app))
    refresh = getattr(app, "_tier_rows_refresh", None)
    if refresh is not None:
        refresh()


def _says(app) -> str:
    row = tiers.table(getattr(app, "config", None))["main"]
    return (f"{NAMES[row['cli']]} sits on the throne ({tiers.describe(row)}). Summon, the throne room and New chat "
            "use it; a chat that is running keeps going.")


def _where(app) -> str:
    import bot_bridge

    directory = getattr(app, "_chat_directory", None)
    if not callable(directory):
        return "Asks go to outbox/, answers come back in inbox/."
    found = bot_bridge.root(directory(), getattr(app, "config", None))
    return f"Asks go to {found.name}/outbox, answers come back in {found.name}/inbox. Empty: the app's data folder."
