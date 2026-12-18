"""Widget tree for the Dungeon. The window class owns behaviour."""

from __future__ import annotations

import tkinter as tk

from cli_avatars.app import center_bar
from cli_avatars.app.close_choice import request_close
from cli_avatars.app.dungeon_nav import attach as attach_nav
from cli_avatars.app.dungeon_sash import make as sash
from cli_avatars.app.dungeon_sash import reflow
from cli_avatars.app.toolbar_kit import DESKTOP, PANEL, WINDOW
from cli_avatars.app.toolbar_widgets import Tab, control, fit_tabs, group, paint

_BG = "#141018"
_BAR = "#111018"
_INK = "#e8e6f4"
_DIM = "#9a98b8"
_FLOOR = "#1a1422"
_TABS = "#0c0a10"
SIZE_TAG = "DungeonWindowSize"


def install_fonts(root, config=None) -> None:
    """Point-sized faces from the ``text`` choice (FONT.1). ``tk scaling`` rebuilds them when the window DPI changes.

    The Font objects stay on the root. A named font disappears if nothing
    keeps a Python reference to it.
    """
    import text_fonts as fonts

    fonts.install(root, config or {})


def mount(view) -> None:
    """Build toolbar, docks, scene, and status bar on ``view.app.root``."""
    root = view.app.root
    install_fonts(root, getattr(view.app, "config", None))
    root.title("Dungeon")
    root.minsize(720, 480)
    root.configure(bg=_BG)
    root.protocol("WM_DELETE_WINDOW", lambda: request_close(view.app))
    _toolbar(view, root)
    _body(view, root)
    bar = tk.Frame(root, bg=_BAR)
    bar.pack(fill="x", side="bottom")
    view.app._status_parent = bar
    view.app._create_hud_win()
    root.bind("<Escape>", view.on_escape)
    root.bind_class(SIZE_TAG, "<Configure>", view._on_configure)
    if SIZE_TAG not in root.bindtags():  # every child carries ".": only the window's own size calls back
        root.bindtags((SIZE_TAG, *root.bindtags()))
    from cli_avatars.app.capture_strip import mount as mount_capture

    view.capture = mount_capture(view)


def repack(view) -> None:
    """Show or hide the right dock without destroying it. Hidden, it keeps its splitter as a thin edge."""
    view._mid.pack_forget()
    view._sash_r.pack_forget()
    view._right.pack_forget()
    if getattr(view, "_right_open", True):
        view._right.pack(side="right", fill="y")
    view._sash_r.pack(side="right", fill="y")
    view._mid.pack(side="left", fill="both", expand=True)
    reflow(view)


def mvp_layout(view) -> bool:
    """On-screen single window. ``build(offscreen=True)`` keeps the legacy chrome probes assert."""
    if getattr(view, "_offscreen", False):
        return False
    from cli_avatars.desktop.settings import mvp_enabled

    return mvp_enabled(getattr(getattr(view, "app", None), "config", None))


def show_center(view, name: str) -> None:
    """``tasks`` opens the Kanban window over the map; any other view takes the centre under the back bar.

    With ``ui.mvp`` the centre stays the Dungeon. ``tasks`` focuses the column on the right.
    """
    if mvp_layout(view):
        from cli_avatars.app.mvp_tasks import HIDDEN_CENTERS

        if name in HIDDEN_CENTERS:
            name = "dungeon"
        elif name == "tasks":
            view._right_open = True
            repack(view)
            from cli_avatars.app.mvp_panel import open_tasks

            open_tasks(view)
            return
    if name == "tasks":
        from cli_avatars.app import kanban_window

        kanban_window.open_window(view)
        return
    was = getattr(view, "_center", "")
    view.scene.pack_forget()
    view._skins.pack_forget()
    view._recap.pack_forget()
    view._mail.pack_forget()
    view._repos.pack_forget()
    view._projects.pack_forget()
    view._memory.pack_forget()
    view._forum.pack_forget()
    view._log.pack_forget()
    view._para.pack_forget()
    view._sessions.pack_forget()
    view._memmap.pack_forget()
    throne = getattr(view, "_throne", None)
    if throne is not None:
        throne.pack_forget()
        if getattr(view, "throne", None) is not None:
            view.throne.hide()
    if name == "recap":
        from cli_avatars.app import recap_panel

        view.app._picker_live = False
        view._recap.pack(fill="both", expand=True)
        view._center = "recap"
        if was != "recap":
            recap_panel.opened(view)
    elif name == "mailroom":
        from cli_avatars.app import mail_panel

        view.app._picker_live = False
        view._mail.pack(fill="both", expand=True)
        view._center = "mailroom"
        if was != "mailroom":
            mail_panel.opened(view)
    elif name == "repos":
        from cli_avatars.app import repos_panel

        view.app._picker_live = False
        view._repos.pack(fill="both", expand=True)
        view._center = "repos"
        if was != "repos":
            repos_panel.opened(view)
    elif name == "projects":
        from cli_avatars.app import projects_panel

        view.app._picker_live = False
        view._projects.pack(fill="both", expand=True)
        view._center = "projects"
        if was != "projects":
            projects_panel.opened(view)
    elif name == "memory":
        from cli_avatars.app import memory_panel

        view.app._picker_live = False
        view._memory.pack(fill="both", expand=True)
        view._center = "memory"
        if was != "memory":
            memory_panel.opened(view)
    elif name == "forum" and getattr(view.app, "_forum_panel", None) is not None:
        view.app._picker_live = False
        view._forum.pack(fill="both", expand=True)
        view._center = "forum"
        view.app._forum_panel.refresh(force=True)
    elif name == "log" and getattr(view.app, "_log_panel", None) is not None:
        view.app._picker_live = False
        view._log.pack(fill="both", expand=True)
        view._center = "log"
        view.app._log_panel.refresh()
    elif name == "para" and getattr(view.app, "_para_panel", None) is not None:
        view.app._picker_live = False
        view._para.pack(fill="both", expand=True)
        view._center = "para"
        view.app._para_panel.refresh()
    elif name in ("sessions", "memmap"):
        from cli_avatars.app import memmap_panel, session_panel

        view.app._picker_live = False
        (session_panel if name == "sessions" else memmap_panel).show(view)
        view._center = name
    elif name == "throne" and throne is not None:
        from cli_avatars.app.throne_panel import ensure

        view.app._picker_live = False
        throne.pack(fill="both", expand=True)
        ensure(view).show()
        view._center = "throne"
    elif name == "skins":
        view._ensure_skins()
        view._skins.pack(fill="both", expand=True)
        view.app._picker_live = True
        kick = getattr(view.app, "_picker_kick", None)
        if kick is not None:
            kick()
        view._center = "skins"
    else:
        view.app._picker_live = False
        view.scene.pack(fill="both", expand=True)
        view._center = "dungeon"
        if was == "throne":
            from cli_avatars.app import onboarding

            onboarding.tick_app(view.app, "dungeon")
    center_bar.sync(view)


def show_right(view) -> None:
    mark(view._rtab_chat, view._right_tab == "chat")
    mark(view._rtab_settings, view._right_tab == "settings")
    mark(view._rtab_needs, view._right_tab == "needs")
    view._settings.pack_forget()
    view._needs.pack_forget()
    view._pop_note.pack_forget()
    try:
        view._chat_host.pack_forget()
    except tk.TclError:
        pass
    if view._right_tab == "settings":
        view._ensure_settings()
        view._settings.pack(in_=view._right_body, fill="both", expand=True)
        return
    if view._right_tab == "needs":
        from cli_avatars.app.needs_panel import ensure

        ensure(view)
        view._needs.pack(in_=view._right_body, fill="both", expand=True)
        return
    if view._pop is not None:
        view._pop_note.pack(fill="both", expand=True)
        return
    view._ensure_chat()
    view._chat_host.pack(in_=view._right_body, fill="both", expand=True)


def paint_floor(canvas) -> None:
    """Agents' kit rooms when they load, else the plain diamond floor."""
    from cli_avatars.app.dungeon_geom import floor_diamonds
    from cli_avatars.app.dungeon_rooms import paint_rooms

    try:
        width, height = int(canvas.winfo_width()), int(canvas.winfo_height())
    except tk.TclError:
        return
    canvas.delete("floor_tile")
    if paint_rooms(canvas):
        return
    for points, shade in floor_diamonds(width, height):
        color = "#3a3348" if shade else "#2a2436"
        canvas.create_polygon(*points, fill=color, outline="#221c2c", tags=("floor", "floor_tile"))


def mark(button, on: bool) -> None:
    paint(button, on)


def escape_controls(app) -> bool:
    """Door and Call home. Hidden unless the shell turned ``desktop.escape`` on."""
    return bool(getattr(app, "desktop_escape", True))


def _toolbar(view, root) -> None:
    """Panel toggles and desktop actions on the left, window actions on the right.

    ``ui.mvp`` hides this bar after it is built and packs the short one. The
    widgets stay, so ``ui.mvp: false`` is the same tree as before.
    """
    bar = tk.Frame(root, bg=_BAR)
    bar.pack(fill="x")
    view._legacy_bar = bar
    app = view.app
    panels = group(bar, PANEL)
    app._chat_btn = control(panels, "chat", text="Chat", command=app._toggle_chat)
    mark(app._chat_btn, getattr(app, "_chat_shown", False))
    app._new_chat_btn = control(panels, "new_chat", text="New chat", command=lambda: _help(app, "new_chat"))
    center_bar.mount_controls(view, panels)
    window = group(bar, WINDOW, side="right")
    app._update_tool = control(window, "update", text="Update", command=lambda: _update(app))
    app._check_tool = control(window, "check", text="Check for updates", command=lambda: _check(app))
    _sync_update(app)
    view._pin = control(window, "pin", text="Pin", command=view.toggle_pin)
    menu = tk.Menu(bar, tearoff=0, bg=_BAR, fg=_INK)
    menu.add_command(label="New chat", command=lambda: _help(app, "new_chat"))
    menu.add_command(label="Take the tour", command=lambda: _help(app, "tour"))
    menu.add_command(label="Start check", command=lambda: _help(app, "start_card"))
    menu.add_separator()
    menu.add_command(label="Quit", command=app._quit)
    control(window, "menu", text="Menu", menu=menu)
    if escape_controls(app):
        desk = group(bar, DESKTOP)
        view._door_btn = control(desk, "door", text="Door: open", command=lambda: _toggle_door(app))
        view._home_btn = control(desk, "home", text="Call home", command=lambda: _call_home(app))
    if mvp_layout(view):
        bar.pack_forget()
        from cli_avatars.app.mvp_panel import pack_toolbar

        pack_toolbar(view, root)


def _help(app, name: str) -> None:
    """START-SETUP.1: New chat, the tour and the start check, from the toolbar and the Menu."""
    from cli_avatars.app import new_chat, start_card, tour

    {"new_chat": new_chat.open_card, "tour": tour.start, "start_card": start_card.reopen}[name](app)


def _body(view, root) -> None:
    body = tk.Frame(root, bg=_BG)
    view._body = body
    body.pack(fill="both", expand=True)
    view._right = tk.Frame(body, bg=_BG, width=360)
    view._right.pack_propagate(False)
    view._sash_r = sash(view, body, "right")
    body.bind("<Configure>", lambda _e: reflow(view))
    view._mid = tk.Frame(body, bg=_BG)
    center_bar.mount_back(view)
    view.scene = tk.Canvas(view._mid, bg=_FLOOR, highlightthickness=0, bd=0)
    view._skins = tk.Frame(view._mid, bg=_BG)
    view._throne = tk.Frame(view._mid, bg=_BG)
    view._recap = tk.Frame(view._mid, bg=_BG)
    view._mail = tk.Frame(view._mid, bg=_BG)
    view._repos = tk.Frame(view._mid, bg=_BG)
    view._projects = tk.Frame(view._mid, bg=_BG)
    view._memory = tk.Frame(view._mid, bg=_BG)
    from cli_avatars.app import memory_panel

    memory_panel.install(view)
    view._forum = tk.Frame(view._mid, bg=_BG)
    from cli_avatars.app import forum_panel

    forum_panel.install(view)
    view._log = tk.Frame(view._mid, bg=_BG)
    from cli_avatars.app import log_panel

    log_panel.install(view)
    view._para = tk.Frame(view._mid, bg=_BG)
    view._sessions = tk.Frame(view._mid, bg=_BG)
    view._memmap = tk.Frame(view._mid, bg=_BG)
    from cli_avatars.app import para_panel

    para_panel.install(view)
    view.scene.bind("<Configure>", lambda _e: paint_floor(view.scene))
    attach_nav(view)
    from cli_avatars.app import map_doors

    view.scene.bind("<Motion>", lambda e: map_doors.hover(view, e.x, e.y), add="+")
    rstrip = tk.Frame(view._right, bg=_TABS)
    view._rstrip = rstrip
    rstrip.pack(fill="x")
    # Pop out is packed first so it keeps its width; the tabs fit in what is left
    view._pop_btn = control(rstrip, "pop", text="Pop out", command=view.toggle_pop)
    view._pop_btn.pack(side="right", padx=6, pady=3)
    rtabs = tk.Frame(rstrip, bg=_TABS)
    rtabs.pack(side="left", fill="x", expand=True)
    view._rtab_chat = Tab(rtabs, "dock_chat", text="Chat", command=lambda: view.set_right(True, "chat"))
    view._rtab_chat.pack(side="left", anchor="s", padx=(6, 2), pady=(4, 0))
    view._rtab_needs = Tab(rtabs, "dock_needs", text="Needs you", command=lambda: view.set_right(True, "needs"))
    view._rtab_needs.pack(side="left", anchor="s", padx=2, pady=(4, 0))
    view._rtab_settings = Tab(
        rtabs, "dock_settings", text="Settings", command=lambda: view.set_right(True, "settings"),
    )
    view._rtab_settings.pack(side="left", anchor="s", padx=2, pady=(4, 0))
    fit_tabs(rtabs, [view._rtab_chat, view._rtab_needs, view._rtab_settings])
    view._right_body = tk.Frame(view._right, bg=_BG)
    view._right_body.pack(fill="both", expand=True)
    # Parent is the root so the chat frame can be packed into a popped-out Toplevel.
    view._chat_host = tk.Frame(root, bg=_BG)
    view._settings = tk.Frame(view._right_body, bg=_BG)
    view._needs = tk.Frame(view._right_body, bg=_BG)
    view._pop_note = tk.Label(
        view._right_body, text="Chat is in its own window.", bg=_BG, fg=_DIM, font="DungeonText",
    )
    view.app._chat_host = view._chat_host
    view._right_open = True
    repack(view)
    show_center(view, "dungeon")
    if mvp_layout(view):
        rstrip.pack_forget()
        from cli_avatars.app.mvp_panel import open_tasks

        open_tasks(view)


def _update(app) -> None:
    from cli_avatars.app import update_ui

    update_ui.start_update(app)


def _check(app) -> None:
    from cli_avatars.app import check_ui

    check_ui.start_check(app)


def _sync_update(app) -> None:
    from cli_avatars.app.update_ui import sync_update_tool

    sync_update_tool(app)


def _toggle_door(app) -> None:
    book = getattr(app, "places", None)
    if book is not None:
        book.toggle_door()


def _call_home(app) -> None:
    book = getattr(app, "places", None)
    if book is not None:
        book.call_everyone()

