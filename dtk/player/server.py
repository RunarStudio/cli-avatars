"""HTTP server on 127.0.0.1: the song list, each song's files, the player page, the vendored alphaTab, renaming,
adding an MP3 or a YouTube or Spotify link (processed by a queued `dtk process` job) and removing a song."""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import uuid
import wave
from io import BytesIO
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

from dtk.process.fetch import LinkError, link_key
from dtk.process.library import find_link
from dtk.process.pipeline import stale

from .jobs import Jobs, process_cmd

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
MAX_UPLOAD = 300 << 20
INCOMING = ".incoming"


class Library:
    """A `dtk process` library: one `<sha256>/` folder per song."""

    def __init__(self, root):
        self.root = Path(root)

    def songs(self) -> list[dict]:
        """Playable songs (score, tempo map and the 4 stems present, made by the current pipeline), by title; songs
        with only a machine file name are "Canción <n>", n their place among those uploads by file name."""
        return [s for s in self._all() if not s.pop("stale")]

    def outdated(self) -> list[dict]:
        """Playable songs with a stage made by an older pipeline version, to redo."""
        return [s for s in self._all() if s.pop("stale")]

    def _all(self) -> list[dict]:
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

    def ready(self, song_id: str) -> bool:
        """True when the song is processed by the current pipeline and playable."""
        return (bool(SONG_ID.fullmatch(song_id)) and all((self.root / song_id / f).is_file() for f in REQUIRED)
                and self._current(self.root / song_id))

    def remove(self, song_id: str) -> bool:
        """Deletes the song's folder (stems, score, lyrics, meta); False when there is no such song."""
        d = self.root / song_id
        if not SONG_ID.fullmatch(song_id) or not d.is_dir():
            return False
        shutil.rmtree(d)
        return True

    def file(self, song_id: str, name: str) -> Path | None:
        """Path of an allowed song file of a current song, or None."""
        if not SONG_ID.fullmatch(song_id) or name not in SONG_FILES or not self._current(self.root / song_id):
            return None
        p = self.root / song_id / name
        return p if p.is_file() else None

    @staticmethod
    def _current(d: Path) -> bool:
        return not stale(_json(d / "meta.json") or {})

    @staticmethod
    def _entry(d: Path) -> dict:
        meta = _json(d / "meta.json") or {}
        tempo = _json(d / "tempo.json") or {}
        bars = tempo.get("bars", [])
        source = meta.get("source") or d.name[:12]
        return {"id": d.name, "title": meta.get("title") or plain_name(source), "artist": meta.get("artist"),
                "source": source, "seconds": _audio_seconds(d), "bars": len(bars),
                "bpm": round(bars[0]["bpm"]) if bars else None, "lyrics": bool(_json(d / "lyrics.json")),
                "link": meta.get("link"), "stale": bool(stale(meta))}


def plain_name(source: str) -> str | None:
    """The file name without its extension and upload stamp; None when only a machine name is left."""
    name = UPLOAD_STAMP.sub("", Path(source).stem, count=1).strip()
    return None if not name or MACHINE_NAME.fullmatch(name) else name


def _audio_seconds(d: Path) -> float | None:
    """The song's audio length as the player measures it: the shortest stem's frames at the first stem's rate."""
    frames, rate = [], None
    try:
        for s in STEMS:
            with wave.open(str(d / "stems" / f"{s}.wav")) as w:
                frames.append(w.getnframes())
                rate = rate or w.getframerate()
    except (OSError, wave.Error, EOFError):
        return None
    return round(min(frames) / rate, 3)


def _json(p: Path):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


class Handler(SimpleHTTPRequestHandler):
    """`/api/songs`, `/api/songs/<id>/<file>`, `/vendor/...` and the player files under `/`; POST adds a song or
    renames one, DELETE removes one."""

    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".alphatex": "text/plain",
                      ".json": "application/json", ".wav": "audio/wav", ".woff2": "font/woff2", ".woff": "font/woff"}

    def __init__(self, *a, library: Library, jobs: Jobs, **kw):
        self.library, self.jobs = library, jobs
        super().__init__(*a, directory=str(WEB), **kw)

    def send_head(self):
        if self.headers.get("Host", "").rsplit(":", 1)[0] not in HOSTS:
            self.send_error(HTTPStatus.FORBIDDEN, "host not allowed")
            return None
        if self.path.split("?")[0] == "/api/songs":
            jobs = self.jobs.list()
            busy = {j.get("song", j["id"]) for j in jobs if j["state"] in ("queued", "running")}
            songs = [s for s in self.library.songs() if s["id"] not in busy]
            body = json.dumps({"songs": songs, "jobs": jobs}).encode()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            return BytesIO(body)
        return super().send_head()

    def _local(self) -> bool:
        """Host and Origin (when sent) are this machine; else answers 403."""
        host = self.headers.get("Host", "").rsplit(":", 1)[0]
        origin = self.headers.get("Origin")
        if host not in HOSTS or (origin and re.sub(r"^https?://|:\d+$", "", origin) not in HOSTS):
            self.send_error(HTTPStatus.FORBIDDEN, "origin not allowed")
            return False
        return True

    def do_POST(self):
        """`POST /api/songs/<id>/title` with `{"title": "..."}` from this page only: 204, else 4xx;
        `POST /api/songs` with an MP3 body, or `{"url": "..."}`, adds a song."""
        if not self._local():
            return None
        if self.path.split("?")[0] == "/api/songs":
            json_body = self.headers.get("Content-Type", "").split(";")[0].strip() == "application/json"
            return self._add_link() if json_body else self._add()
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

    def _add(self):
        """MP3 body, file name in `X-File-Name` (URL-encoded): 200 `{"id", "cached": true}` when the song is already
        processed, else 202 `{"id", "job"}` with the queued (or already running) job."""
        name = Path(unquote(self.headers.get("X-File-Name", ""))).name.strip()
        size = int(self.headers.get("Content-Length") or 0)
        if not name.lower().endswith(".mp3"):
            return self.send_error(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, "expected an .mp3 file")
        if not 0 < size <= MAX_UPLOAD:
            return self.send_error(HTTPStatus.REQUEST_ENTITY_TOO_LARGE if size else HTTPStatus.LENGTH_REQUIRED)
        incoming = self.library.root / INCOMING
        incoming.mkdir(parents=True, exist_ok=True)
        part, h, left = incoming / f"{uuid.uuid4().hex}.part", hashlib.sha256(), size
        with open(part, "wb") as f:
            while left:
                chunk = self.rfile.read(min(left, 1 << 20))
                if not chunk:
                    break
                h.update(chunk)
                f.write(chunk)
                left -= len(chunk)
        if left:
            part.unlink()
            return self.send_error(HTTPStatus.BAD_REQUEST, "upload cut short")
        song_id = h.hexdigest()
        if self.library.ready(song_id):
            part.unlink()
            return self._json(HTTPStatus.OK, {"id": song_id, "cached": True})
        if self.jobs.busy(song_id):
            part.unlink()
        else:
            (incoming / song_id).mkdir(exist_ok=True)
            part.replace(incoming / song_id / name)
        job = self.jobs.add(song_id, incoming / song_id / name, name)
        return self._json(HTTPStatus.ACCEPTED, {"id": song_id, "job": job})

    def _add_link(self):
        """`{"url": "<YouTube or Spotify track link>"}`: 200 `{"id", "cached": true}` when that link's song is ready,
        400 `{"error"}` (Spanish) for a link DTK cannot import, else 202 `{"id", "job"}`, the job keyed by the link."""
        try:
            url = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length") or 0), 4096)))["url"]
            key = link_key(url)
        except LinkError as e:
            return self._json(HTTPStatus.BAD_REQUEST, {"error": str(e)})
        except (ValueError, KeyError, TypeError, AttributeError):
            return self._json(HTTPStatus.BAD_REQUEST, {"error": "Pega un enlace de YouTube o Spotify."})
        song = find_link(self.library.root, key)
        if song and self.library.ready(song.name):
            return self._json(HTTPStatus.OK, {"id": song.name, "cached": True})
        job = self.jobs.add(hashlib.sha256(key.encode()).hexdigest(), url.strip(), url.strip())
        return self._json(HTTPStatus.ACCEPTED, {"id": job["id"], "job": job})

    def do_DELETE(self):
        """`DELETE /api/songs/<id>`: removes the song and its failed job; 409 while it is being processed."""
        if not self._local():
            return None
        m = re.fullmatch(r"/api/songs/([0-9a-f]{64})", self.path.split("?")[0])
        if not m:
            return self.send_error(HTTPStatus.NOT_FOUND)
        if self.jobs.busy(m[1]):
            return self.send_error(HTTPStatus.CONFLICT, "song is being processed")
        known = m[1] in {j["id"] for j in self.jobs.list()}
        self.jobs.forget(m[1])
        if not self.library.remove(m[1]) and not known:
            return self.send_error(HTTPStatus.NOT_FOUND)
        self.send_response(HTTPStatus.NO_CONTENT)
        self.end_headers()

    def _json(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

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


def make_server(library, port: int = 8765, cmd=process_cmd) -> ThreadingHTTPServer:
    """The player server bound to 127.0.0.1 only (port 0 picks a free one); `httpd.jobs` runs `cmd` per added song
    and, from the start, per song made by an older pipeline."""
    jobs = Jobs(library, cmd)
    for s in Library(library).outdated():
        jobs.add(s["id"], Path(library) / s["id"], s["title"])
    httpd = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, library=Library(library), jobs=jobs))
    httpd.jobs = jobs
    return httpd
