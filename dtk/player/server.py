"""HTTP server on 127.0.0.1: the song list, each song's files, the player page, the vendored alphaTab and song renaming."""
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
UPLOAD_STAMP = re.compile(r"\d{8}T\d{6}Z-")  # prefix the Discord liaison gives an upload
MACHINE_NAME = re.compile(r"liaison-[0-9a-f]+-\d+")
MAX_TITLE = 120


class Library:
    """A `dtk process` library: one `<sha256>/` folder per song."""

    def __init__(self, root):
        self.root = Path(root)

    def songs(self) -> list[dict]:
        """Playable songs (score, tempo map and the 4 stems present), by title; songs with only a machine file
        name are "Canción <n>", n their place among those uploads by file name."""
        out = []
        for d in sorted(self.root.iterdir()) if self.root.is_dir() else ():
            if SONG_ID.fullmatch(d.name) and all((d / f).is_file() for f in REQUIRED):
                out.append(self._entry(d))
        uploads = sorted((s for s in out if plain_name(s["source"]) is None), key=lambda s: s["source"])
        for n, s in enumerate(uploads, 1):
            s["title"] = s["title"] or f"Canción {n}"
        for s in out:
            del s["source"]
        return sorted(out, key=lambda s: s["title"].lower())

    def rename(self, song_id: str, title: str) -> bool:
        """Sets the song's title in its meta.json (blank: back to the plain name); False when there is no such song."""
        if not SONG_ID.fullmatch(song_id) or not (self.root / song_id / "meta.json").is_file():
            return False
        p = self.root / song_id / "meta.json"
        meta = _json(p) or {}
        title = " ".join(title.split())[:MAX_TITLE]
        if title:
            meta["title"] = title
        else:
            meta.pop("title", None)
        tmp = p.with_suffix(".tmp")
        tmp.write_text(json.dumps(meta, indent=1, ensure_ascii=False), encoding="utf-8")
        tmp.replace(p)
        return True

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
        source = meta.get("source") or d.name[:12]
        return {"id": d.name, "title": meta.get("title") or plain_name(source), "artist": meta.get("artist"),
                "source": source, "seconds": tempo.get("end_s"), "bars": len(bars),
                "bpm": round(bars[0]["bpm"]) if bars else None, "lyrics": (d / "lyrics.json").is_file()}


def plain_name(source: str) -> str | None:
    """The file name without its extension and upload stamp; None when only a machine name is left."""
    name = UPLOAD_STAMP.sub("", Path(source).stem, count=1).strip()
    return None if not name or MACHINE_NAME.fullmatch(name) else name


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

    def do_POST(self):
        """`POST /api/songs/<id>/title` with `{"title": "..."}` from this page only: 204, else 4xx."""
        host = self.headers.get("Host", "").rsplit(":", 1)[0]
        origin = self.headers.get("Origin")
        if host not in HOSTS or (origin and re.sub(r"^https?://|:\d+$", "", origin) not in HOSTS):
            return self.send_error(HTTPStatus.FORBIDDEN, "origin not allowed")
        m = re.fullmatch(r"/api/songs/([^/]+)/title", self.path.split("?")[0])
        if not m:
            return self.send_error(HTTPStatus.NOT_FOUND)
        if self.headers.get("Content-Type", "").split(";")[0].strip() != "application/json":
            return self.send_error(HTTPStatus.UNSUPPORTED_MEDIA_TYPE)
        try:
            body = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length") or 0), 4096)))
            title = body["title"]
            if not isinstance(title, str):
                raise TypeError
        except (ValueError, KeyError, TypeError):
            return self.send_error(HTTPStatus.BAD_REQUEST, "expected {\"title\": \"...\"}")
        if not self.library.rename(m[1], title):
            return self.send_error(HTTPStatus.NOT_FOUND)
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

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
