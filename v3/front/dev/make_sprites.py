"""Dibuja los sprites provisionales de v3/skins: python v3/front/dev/make_sprites.py"""

from __future__ import annotations

import struct
import zlib
from pathlib import Path

SKINS = Path(__file__).resolve().parents[2] / "skins"
SIDE = 32
STATES = ("idle", "thinking", "busy", "blocked", "ended")
FRAMES = 4
# contorno, cuerpo, cara, detalle, luz
LOOKS = {
    "clean": ("#2b3444", "#8fa3c2", "#f2f5fa", "#46566f", "#1f5fd6"),
    "signal_deck": ("#05090b", "#3a5563", "#0f1c22", "#ffb347", "#5cc8d7"),
    "paper_town": ("#24302b", "#d9643a", "#fff4dc", "#2f6153", "#f2c14e"),
}


class Canvas:
    def __init__(self, width: int, height: int) -> None:
        self.width, self.height, self.pixels = width, height, {}

    def rect(self, x: int, y: int, w: int, h: int, color: str) -> None:
        for py in range(max(y, 0), min(y + h, self.height)):
            for px in range(max(x, 0), min(x + w, self.width)):
                self.pixels[px, py] = color

    def poly(self, points: list[tuple[int, int]], color: str) -> None:
        for y in range(self.height):
            cuts = sorted(
                x1 + (y + 0.5 - y1) * (x2 - x1) / (y2 - y1)
                for (x1, y1), (x2, y2) in zip(points, points[1:] + points[:1]) if (y1 <= y + 0.5) != (y2 <= y + 0.5)
            )
            for left, right in zip(cuts[::2], cuts[1::2]):
                self.rect(round(left), y, round(right) - round(left), 1, color)

    def outline(self, color: str) -> None:
        edge = {(x + dx, y + dy) for x, y in self.pixels for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))}
        for x, y in edge - self.pixels.keys():
            self.rect(x, y, 1, 1, color)

    def paste(self, other: Canvas, x: int, y: int) -> None:
        self.pixels.update({(x + px, y + py): color for (px, py), color in other.pixels.items()})

    def save(self, path: Path) -> None:
        def chunk(kind: bytes, data: bytes) -> bytes:
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

        def pixel(x: int, y: int) -> bytes:
            return bytes.fromhex(self.pixels[x, y][1:]) + b"\xff" if (x, y) in self.pixels else bytes(4)

        rows = b"".join(b"\0" + b"".join(pixel(x, y) for x in range(self.width)) for y in range(self.height))
        head = struct.pack(">IIBBBBB", self.width, self.height, 8, 6, 0, 0, 0)
        path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", head) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def draw_head(c: Canvas, skin: str, y: int, eyes: str) -> None:
    _, body, face, detail, light = LOOKS[skin]
    if skin == "clean":
        c.rect(11, y, 10, 9, body)
        c.rect(10, y + 1, 12, 7, body)
        c.rect(12, y + 2, 8, 5, face)
    elif skin == "signal_deck":
        c.rect(9, y, 14, 9, body)
        c.rect(10, y + 1, 12, 7, face)
        c.rect(20, y - 4, 1, 4, detail)
        c.rect(19, y - 5, 3, 2, detail)
    else:
        c.rect(11, y + 1, 10, 8, face)
        c.poly([(9, y + 2), (16, y - 6), (23, y + 2)], detail)
    ink = light if skin == "signal_deck" else LOOKS[skin][0]
    size = {"open": (2, 3), "up": (2, 2), "shut": (2, 1)}[eyes]
    for x in (12, 18):
        c.rect(x, y + (3 if eyes != "shut" else 5), *size, ink)


def draw_bot(skin: str, state: str, frame: int) -> Canvas:
    _, body, _, detail, light = LOOKS[skin]
    c = Canvas(SIDE, SIDE)
    low = {"idle": (0, 0, 1, 1), "busy": (1, 0, 1, 0), "ended": (0, 2, 4, 6)}.get(state, (0,) * 4)[frame]
    head, trunk = 8 + low, 17 + low
    for x in (12, 17):
        c.rect(x, 25, 3, 5, detail)
    if state == "ended" and frame > 1:
        c.rect(9, 28, 14, 2, detail)
    c.rect(11, trunk, 10, min(9, 30 - trunk), body)
    c.rect(14, trunk + 2, 4, 2, light)
    if state == "blocked":  # los dos brazos arriba, moviéndose
        c.rect(6 - frame % 2, 5, 3, 13, body)
        c.rect(23 + frame % 2, 5, 3, 13, body)
        c.rect(8, 16, 16, 3, body)
    elif state == "thinking":  # una mano en la barbilla
        c.rect(8, trunk + 1, 3, 7, body)
        c.rect(21, trunk, 3, 4, body)
        c.rect(20, trunk - 2, 3, 3, light)
    elif state == "busy":  # teclea en una mesa
        c.rect(21, trunk + 1 + frame % 2, 6, 3, body)
        c.rect(6, trunk + 2 - frame % 2, 5, 3, body)
    else:
        c.rect(8, trunk + 1, 3, 7, body)
        c.rect(21, trunk + 1, 3, 7, body)
    draw_head(c, skin, head, {"thinking": "up", "busy": "open", "ended": "open" if frame < 2 else "shut"}.get(state, "open"))
    if state == "busy":
        c.rect(3, 23, 26, 3, detail)
        c.rect(5, 26, 2, 4, detail)
        c.rect(25, 26, 2, 4, detail)
        c.rect(23, 19 - frame % 2, 5, 4, light)
    if state == "thinking":
        for dot in range(frame):
            c.rect(23 + dot * 3, 6 - dot * 2, 2, 2, light)
    c.outline(LOOKS[skin][0])
    return c


def draw_town() -> Canvas:
    """Fondo de paper_town: casas y colinas recortadas; se repite a lo ancho."""
    w, h, ground = 480, 184, 132
    c = Canvas(w, h)
    c.rect(0, 0, w, h, "#bcdcea")
    for x, y, size in ((40, 26, 60), (210, 14, 76), (372, 34, 52)):
        c.rect(x, y, size, 12, "#fbfcf6")
        c.rect(x + 12, y - 8, size // 2, 8, "#fbfcf6")
    c.poly([(0, ground), (0, 104), (90, 72), (190, 108), (300, 66), (400, 100), (w, 104), (w, ground)], "#a5cbb4")
    for x, width, height, wall, roof in (
        (24, 46, 40, "#fff4dc", "#b0305c"), (78, 34, 58, "#f6d9b8", "#2f6153"), (176, 58, 36, "#fbfcf6", "#d9643a"),
        (246, 36, 52, "#fff4dc", "#0b5c8a"), (346, 44, 44, "#f6d9b8", "#b0305c"), (398, 52, 32, "#fbfcf6", "#2f6153"),
    ):
        top = ground - height
        c.rect(x + 3, top + 3, width, height - 3, "#24302b")
        c.poly([(x - 5, top), (x + width // 2, top - 20), (x + width + 5, top)], roof)
        c.rect(x, top, width, height, wall)
        c.rect(x + width // 2 - 5, ground - 16, 10, 16, roof)
        for wx in range(x + 7, x + width - 10, 16):
            c.rect(wx, top + 8, 8, 8, "#8fc3da")
    c.rect(0, ground, w, h - ground, "#8fb98a")
    c.rect(0, ground, w, 3, "#24302b")
    return c


def main() -> None:
    for skin in LOOKS:
        sheet = Canvas(SIDE * FRAMES, SIDE * len(STATES))
        for row, state in enumerate(STATES):
            for frame in range(FRAMES):
                sheet.paste(draw_bot(skin, state, frame), frame * SIDE, row * SIDE)
        sheet.save(SKINS / skin / f"{skin}.png")
    draw_town().save(SKINS / "paper_town" / "town_bg.png")


if __name__ == "__main__":
    main()
