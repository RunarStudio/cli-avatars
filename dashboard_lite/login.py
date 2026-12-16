"""LITE.login: sign the lite panel's git sync in to Bitbucket with the Atlassian email and a Bitbucket API token.

The pair is checked once against Bitbucket's REST API (``GET /2.0/user``, email:token as Basic auth), then handed to
git's own credential helper (``git credential approve``; Git Credential Manager on Windows) for the remote's host. Git
over HTTPS takes the API token with the remote's username or the static ``x-bitbucket-api-token-auth`` (Atlassian,
"Using API tokens"). The token never reaches a file, URL, argv, log or reply of ours: ``lite-login.json`` keeps the
email and the Bitbucket name to show. Logout runs ``git credential reject``.
"""

from __future__ import annotations

import base64
import json
import re
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path
from typing import Callable
from urllib.parse import urlsplit

from dashboard_lite.sync import _run

API = "https://api.bitbucket.org/2.0"
STATIC_USER = "x-bitbucket-api-token-auth"
CONFIG_NAME = "lite-login.json"
CHECK_TIMEOUT_S = 15
MAX_CONFIG = 16 * 1024
_EMAIL = re.compile(r"[^\s@]{1,64}@[^\s@]{1,190}")
_TOKEN = re.compile(r"[\x21-\x7e]{1,512}")
_FIELD = re.compile(r"[^\x00-\x1f\x7f]{1,255}")
NOTICES = {
    "input": "Escribe el correo de tu cuenta de Bitbucket y un token de API.",
    "bad": "Bitbucket no acepta ese correo y token. Revisa el correo de tu cuenta Atlassian y copia el token de nuevo.",
    "scope": "El token no tiene los permisos necesarios: read:user, read:repository y write:repository de Bitbucket.",
    "offline": "No se pudo contactar con Bitbucket. Revisa la conexión e inténtalo otra vez.",
    "helper": "Git no tiene un gestor de credenciales (credential.helper) donde guardar el token; "
              "Git for Windows trae uno (Git Credential Manager).",
}


class LoginError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code
        self.notice = NOTICES[code]


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def config_path() -> Path:
    from events import app_data_dir
    return app_data_dir() / CONFIG_NAME


def target(remote_url: str) -> tuple[str, str, str]:
    """Protocol, host and git username the credential is stored for; a non-HTTP remote falls back to Bitbucket."""
    parts = urlsplit(remote_url or "")
    if parts.scheme not in ("https", "http") or not parts.hostname or not _FIELD.fullmatch(parts.netloc):
        return "https", "bitbucket.org", STATIC_USER
    host = parts.netloc.rpartition("@")[2]
    return parts.scheme, host, parts.username or STATIC_USER


def check(email: str, token: str, api: str = API) -> str:
    """The Bitbucket display name for the pair, or a ``LoginError`` (bad pair, missing scope, unreachable)."""
    pair = base64.b64encode(f"{email}:{token}".encode()).decode()
    request = urllib.request.Request(f"{api}/user", headers={"Authorization": f"Basic {pair}",
                                                              "Accept": "application/json"})
    try:
        with urllib.request.build_opener(_NoRedirect).open(request, timeout=CHECK_TIMEOUT_S) as reply:
            data = json.loads(reply.read(64 * 1024).decode("utf-8"))
    except urllib.error.HTTPError as err:
        raise LoginError({401: "bad", 403: "scope"}.get(err.code, "offline")) from None
    except (OSError, ValueError):
        raise LoginError("offline") from None
    name = data.get("display_name") or data.get("nickname") if isinstance(data, dict) else ""
    name = "".join(c for c in str(name or "Bitbucket") if unicodedata.category(c)[0] != "C")
    return name[:80] or "Bitbucket"


def credential(cwd: Path, action: str, fields: dict) -> tuple[int, str]:
    """``git credential <action>`` with the fields on stdin, never in argv."""
    feed = "".join(f"{key}={value}\n" for key, value in fields.items()) + "\n"
    return _run(cwd, ["credential", action], feed=feed)


class Login:
    def __init__(self, path: Path, api: str = API, remote_url: Callable[[], str] = lambda: "",
                 cwd: Path | None = None):
        self.path = Path(path)
        self.api = api
        self.remote_url = remote_url
        self.cwd = Path(cwd) if cwd else self.path.parent

    def _saved(self) -> dict:
        try:
            raw = self.path.read_bytes() if self.path.stat().st_size <= MAX_CONFIG else b""
            data = json.loads(raw.decode("utf-8"))
        except (OSError, ValueError):
            return {}
        keys = ("email", "name", "protocol", "host", "username")
        good = isinstance(data, dict) and all(isinstance(data.get(k), str) and _FIELD.fullmatch(data[k]) for k in keys)
        return data if good else {}

    def status(self) -> dict:
        saved = self._saved()
        return {"state": "on", "name": saved["name"]} if saved else {"state": "off", "name": ""}

    def sign_in(self, email: object, token: object) -> dict:
        if not (isinstance(email, str) and _EMAIL.fullmatch(email) and isinstance(token, str)
                and _TOKEN.fullmatch(token)):
            raise LoginError("input")
        name = check(email, token, self.api)
        protocol, host, username = target(self.remote_url())
        where = {"protocol": protocol, "host": host, "username": username}
        self.cwd.mkdir(parents=True, exist_ok=True)
        credential(self.cwd, "approve", {**where, "password": token})
        code, out = credential(self.cwd, "fill", where)
        if code or f"password={token}" not in out.splitlines():
            raise LoginError("helper")
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps({"email": email, "name": name, **where}), encoding="utf-8")
        tmp.replace(self.path)
        return self.status()

    def sign_out(self) -> dict:
        saved = self._saved()
        if saved:
            credential(self.cwd, "reject", {k: saved[k] for k in ("protocol", "host", "username")})
        self.path.unlink(missing_ok=True)
        return self.status()
