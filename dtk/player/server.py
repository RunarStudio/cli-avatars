"""Read-only HTTP server on 127.0.0.1: the song list, each song's files, the player page and the vendored alphaTab."""
from __future__ import annotations

import json
import re
from io import BytesIO
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE / "web"
VENDOR = HERE.parent / "design" / "vendor"
STEMS = ("drums", "bass", "vocals", "other")
SONG_FILES = ("score.alphatex", "tempo.json", "beats.json", "lyrics.json", "meta.json") + tuple(f"stems/{s}.wav" for s in STEMS)
REQUIRED = ("score.alphatex", "tempo.json") + tuple(f"stems/{s}.wav" for s in STEMS)
SONG_ID = re.compile(r"[0-9a-f]{64}")
HOSTS = {"127.0.0.1", "localhost"}
MISSING = str(WEB / "__missing__")


class Library:
    """A `dtk process` library: one `<sha256>/` folder per song."""

    def __init__(self, root):
        self.root = Path(root)

    def songs(self) -> list[dict]:
        """Playable songs (score, tempo map and the 4 stems present), by title."""
        out = []
        for d in sorted(self.root.iterdir()) if self.root.is_dir() else ():
            if SONG_ID.fullmatch(d.name) and all((d / f).is_file() for f in REQUIRED):
                out.append(self._entry(d))
        return sorted(out, key=lambda s: s["title"].lower())

    def file(self, song_id: str, name: str) -> Path | None:
        """Path of an allowed song file, or None."""
        if not SONG_ID.fullmatch(song_id) or name not in SONG_FILES:
            return None
        p = self.root / song_id / name
        return p if p.is_file() else None

    @staticmethod
    def _entry(d: Path) -> dict:
        meta = _json(d / "meta.json") or {}
        tempo = _json(d / "tempo.json") or {}
        bars = tempo.get("bars", [])
        title = meta.get("title") or Path(meta.get("source") or d.name[:12]).stem
        return {"id": d.name, "title": title, "seconds": tempo.get("end_s"), "bars": len(bars),
                "bpm": round(bars[0]["bpm"]) if bars else None, "lyrics": (d / "lyrics.json").is_file()}


def _json(p: Path):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


class Handler(SimpleHTTPRequestHandler):
    """`/api/songs`, `/api/songs/<id>/<file>`, `/vendor/...` and the player files under `/`; GET and HEAD only."""

    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".alphatex": "text/plain",
                      ".json": "application/json", ".wav": "audio/wav", ".woff2": "font/woff2", ".woff": "font/woff"}

    def __init__(self, *a, library: Library, **kw):
        self.library = library
        super().__init__(*a, directory=str(WEB), **kw)

    def send_head(self):
        if self.headers.get("Host", "").rsplit(":", 1)[0] not in HOSTS:
            self.send_error(HTTPStatus.FORBIDDEN, "host not allowed")
            return None
        if self.path.split("?")[0] == "/api/songs":
            body = json.dumps({"songs": self.library.songs()}).encode()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            return BytesIO(body)
        return super().send_head()

    def translate_path(self, path):
        path = path.split("?")[0].split("#")[0]
        m = re.fullmatch(r"/api/songs/([^/]+)/(.+)", path)
        if m:
            p = self.library.file(m[1], m[2])
            return str(p) if p else MISSING
        if path.startswith("/vendor/"):
            p = (VENDOR / path[len("/vendor/"):]).resolve()
            return str(p) if p.is_relative_to(VENDOR) else MISSING
        return super().translate_path(path)

    def list_directory(self, path):
        self.send_error(HTTPStatus.NOT_FOUND)
        return None

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


def make_server(library, port: int = 8765) -> ThreadingHTTPServer:
    """The player server bound to 127.0.0.1 only (port 0 picks a free one)."""
    return ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, library=Library(library)))
