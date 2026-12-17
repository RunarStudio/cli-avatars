"""System-tray icon. Menu callbacks are injected via the app.

Each callback is scheduled with ``root.after(0, ...)`` so pystray's thread
never touches Tk widgets directly. RESOURCE-SAFETY: the icon carries the running
CLI count, its tooltip and first menu line say how many run and the RAM they use.
"""

import threading

from activity import toggle_activity
from bundle_paths import asset_path
from cli_avatars.desktop.capabilities import HAS_PIL
from cli_avatars.paths import images_dir

if HAS_PIL:
    try:
        from PIL import Image
    except ImportError:
        HAS_PIL = False


# 3x5 digits, rows top to bottom, drawn in code for the count badge.
_DIGITS = {
    "0": ("111", "101", "101", "101", "111"), "1": ("010", "110", "010", "010", "111"),
    "2": ("111", "001", "111", "100", "111"), "3": ("111", "001", "111", "001", "111"),
    "4": ("101", "101", "111", "001", "001"), "5": ("111", "100", "111", "001", "111"),
    "6": ("111", "100", "111", "101", "111"), "7": ("111", "001", "010", "010", "010"),
    "8": ("111", "101", "111", "101", "111"), "9": ("111", "101", "111", "001", "111"),
}


def badge(base, count: int):
    """``base`` with the running CLI count in a red disc at the top right; 0 leaves it as it is."""
    image = base.copy()
    if count <= 0:
        return image
    from PIL import ImageDraw

    side = image.size[0]
    disc = side * 9 // 16
    left = side - disc
    draw = ImageDraw.Draw(image)
    draw.ellipse((left, 0, side - 1, disc - 1), fill=(196, 30, 40, 255), outline=(255, 236, 200, 255))
    scale = max(1, disc // 8)
    rows = _DIGITS[str(min(count, 9))]
    x0 = left + (disc - 3 * scale) // 2
    y0 = (disc - 5 * scale) // 2
    for y, row in enumerate(rows):
        for x, bit in enumerate(row):
            if bit == "1":
                draw.rectangle((x0 + x * scale, y0 + y * scale, x0 + (x + 1) * scale - 1, y0 + (y + 1) * scale - 1),
                               fill=(255, 255, 255, 255))
    return image


def show_status(app, line: str, count: int) -> None:
    """Tooltip and badge from the RAM watchdog; the icon is redrawn only when the count changes."""
    icon = getattr(app, "_tray", None)
    if icon is None:
        return
    app._tray_line = line
    try:
        icon.title = ("CLI Avatars · " + line)[:120]
        if getattr(app, "_tray_count", 0) != count and getattr(app, "_tray_base", None) is not None:
            app._tray_count = count
            icon.icon = badge(app._tray_base, count)
            icon.update_menu()
    except Exception:
        pass


def _setup_tray(self):
    if not HAS_PIL:
        return
    try:
        import pystray
        caine_path = asset_path("Caine_Icon.png")
        if not caine_path.exists():
            caine_path = images_dir() / "Caine_Icon.png"
        if caine_path.exists():
            icon_img = Image.open(str(caine_path)).convert("RGBA").resize((32, 32), Image.NEAREST)
        else:
            icon_img = Image.new("RGBA", (32, 32), (68, 136, 255, 255))
        self._tray_base, self._tray_count = icon_img, 0
        items = [
            pystray.MenuItem(
                lambda item: getattr(self, "_tray_line", "No CLI running"), None, enabled=False,
            ),
            pystray.MenuItem(
                "Show Dungeon", lambda icon, item: self.root.after(0, self._show_hud_win), default=True,
            ),
        ]
        # ``desktop.escape`` off: no Door or Call home. Quit stays on the menu.
        if getattr(self, "desktop_escape", True):
            items.append(pystray.MenuItem(
                self._door_label, lambda icon, item: self.root.after(0, self._toggle_door),
            ))
            items.append(pystray.MenuItem(
                "Call home", lambda icon, item: self.root.after(0, self._call_home),
            ))
        reason = getattr(self, "_update_block", "Checking git and PyInstaller")
        update_label = "Update app" if not reason else "Update app — " + reason
        items.append(pystray.MenuItem(
            update_label[:120],
            lambda icon, item: self.root.after(0, self._update_app),
            enabled=lambda item: not getattr(self, "_update_block", "x"),
        ))
        items.append(pystray.MenuItem(
            "Check for updates",
            lambda icon, item: self.root.after(0, self._check_updates),
            enabled=lambda item: not self._check_block(),
        ))
        items.append(pystray.MenuItem(
            "Activity bubbles",
            lambda icon, item: self.root.after(0, lambda: toggle_activity(self)),
            checked=lambda item: bool(getattr(getattr(self, "bubbles_cfg", None), "activity", True)),
        ))
        items.append(pystray.Menu.SEPARATOR)
        items.append(pystray.MenuItem("Quit", lambda icon, item: self.root.after(0, self._quit)))
        menu = pystray.Menu(*items)
        self._tray = pystray.Icon(
            "Dungeon", icon_img, "CLI Avatars", menu,
            on_activate=lambda icon: self.root.after(0, self._show_hud_win),
        )
        threading.Thread(target=self._tray.run, daemon=True).start()
    except Exception as e:
        print(f"[overlay] tray icon failed: {e}")
        self._tray = None


def setup_tray(app: object) -> None:
    return _setup_tray(app)
