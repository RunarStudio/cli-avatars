"""LITE.1: the lite panel's server: stdlib ``http.server`` on 127.0.0.1 over a local vault folder; LITE.2 adds the
sync badge (``GET /api/sync``) and one manual sync cycle (``POST /api/sync``); LITE.login adds the Bitbucket
sign-in (``GET /api/login``, ``POST /api/login`` with email + API token, ``POST /api/logout``).

A random token per run rides in the printed URL's fragment; the page sends it back as ``X-Lite-Token``. Every POST
also needs ``X-Lite-CSRF``, a JSON body and a same-origin ``Origin``, and is capped at ``MAX_BODY`` before it is
read. Only the files in ``static/`` and the rooms and notes ``room_read`` lists are ever served.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from dashboard_lite.login import Login, LoginError
from dashboard_lite.sync import Syncer
from vault import room_read

HOST = "127.0.0.1"
MAX_BODY = 64 * 1024
STATIC = Path(__file__).resolve().parent / "static"
FILES = {"/": ("index.html", "text/html; charset=utf-8"), "/lite.css": ("lite.css", "text/css; charset=utf-8"),
         "/lite.js": ("lite.js", "text/javascript; charset=utf-8")}
CSP = ("default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; "
       "base-uri 'none'; frame-ancestors 'none'; form-action 'none'")


class LiteServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, vault: Path, port: int, syncer: Syncer | None = None, login: Login | None = None):
        self.vault = Path(vault)
        self.syncer = syncer
        self.login = login
        self.token = secrets.token_urlsafe(32)
        self.csrf = hmac.new(self.token.encode(), b"cli-avatars-lite-csrf", hashlib.sha256).hexdigest()
        super().__init__((HOST, port), Handler)


def make_server(vault: Path | str, port: int = 0, syncer: Syncer | None = None,
                login: Login | None = None) -> LiteServer:
    return LiteServer(Path(vault), port, syncer, login)


def url(httpd: LiteServer) -> str:
    return f"http://{HOST}:{httpd.server_address[1]}/#{httpd.token}"


class Handler(BaseHTTPRequestHandler):
    server: LiteServer
    server_version = "cli-avatars-lite"
    sys_version = ""

    def log_message(self, *args) -> None:
        """No request log: URLs and headers may carry the token."""

    def do_GET(self) -> None:
        if not self._host_ok():
            return self._send(403, {"error": "host"})
        parts = urlsplit(self.path)
        if parts.path in FILES:
            name, kind = FILES[parts.path]
            return self._send(200, (STATIC / name).read_bytes(), kind)
        if not parts.path.startswith("/api/"):
            return self._send(404, {"error": "not found"})
        if not self._token_ok():
            return self._send(401, {"error": "token"})
        if parts.path == "/api/tasks":
            rows = [r.summary() for r in room_read.rooms(self.server.vault)]
            return self._send(200, {"tasks": rows, "read_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
                                    "csrf": self.server.csrf, "sync": self._sync_status(),
                                    "login": self._login_status()})
        if parts.path == "/api/sync":
            return self._send(200, self._sync_status())
        if parts.path == "/api/login":
            return self._send(200, self._login_status())
        if parts.path == "/api/task":
            rel = parse_qs(parts.query).get("rel", [""])[0]
            found = room_read.room(self.server.vault, rel) if rel else None
            return self._send(200, found.detail()) if found else self._send(404, {"error": "no such room"})
        return self._send(404, {"error": "not found"})

    def do_POST(self) -> None:
        if not self._host_ok():
            return self._send(403, {"error": "host"})
        if not self._token_ok():
            return self._send(401, {"error": "token"})
        origin = self.headers.get("Origin")
        if not hmac.compare_digest(self.headers.get("X-Lite-CSRF", "").encode(), self.server.csrf.encode()) or (
                origin is not None and origin != f"http://{self.headers.get('Host')}"):
            return self._send(403, {"error": "csrf"})
        if self.headers.get("Content-Type", "").split(";")[0].strip() != "application/json":
            return self._send(415, {"error": "json only"})
        try:
            size = int(self.headers.get("Content-Length", ""))
        except ValueError:
            return self._send(411, {"error": "length"})
        if size < 0:
            return self._send(400, {"error": "length"})
        if size > MAX_BODY:
            self.close_connection = True
            return self._send(413, {"error": "too big"})
        raw = self.rfile.read(size)
        route = urlsplit(self.path).path
        if route == "/api/sync":
            syncer = self.server.syncer
            return self._send(200, syncer.cycle(manual=True) if syncer else self._sync_status())
        if route in ("/api/login", "/api/logout") and self.server.login:
            return self._login(route, raw)
        return self._send(404, {"error": "no such write route"})

    def _login(self, route: str, raw: bytes) -> None:
        """Sign in or out; the token is only passed on to ``Login`` and never echoed."""
        if route == "/api/logout":
            return self._send(200, self.server.login.sign_out())
        try:
            data = json.loads(raw.decode("utf-8"))
        except ValueError:
            data = None
        if not isinstance(data, dict):
            data = {}
        try:
            return self._send(200, self.server.login.sign_in(data.get("email"), data.get("token")))
        except LoginError as err:
            return self._send(400, {"error": err.code, "notice": err.notice})

    def _login_status(self) -> dict:
        login = self.server.login
        return login.status() if login else {"state": "none", "name": ""}

    def _sync_status(self) -> dict:
        syncer = self.server.syncer
        return syncer.status() if syncer else {"state": "off", "last_sync": "", "pending": 0, "notice": ""}

    def _own_host(self) -> str:
        return f"{HOST}:{self.server.server_address[1]}"

    def _host_ok(self) -> bool:
        port = self.server.server_address[1]
        return self.headers.get("Host", "") in (self._own_host(), f"localhost:{port}")

    def _token_ok(self) -> bool:
        return hmac.compare_digest(self.headers.get("X-Lite-Token", "").encode(), self.server.token.encode())

    def _send(self, code: int, data: object, kind: str = "application/json; charset=utf-8") -> None:
        body = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", CSP)
        self.end_headers()
        self.wfile.write(body)
