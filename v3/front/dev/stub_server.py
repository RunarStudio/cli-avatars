"""Servidor de pruebas del tablero: datos inventados, en memoria y solo en este equipo.

    python v3/front/dev/stub_server.py [--fixture load] [--activity 3] [--port 47801]

Abre el enlace que imprime. Mientras corre acepta órdenes por teclado: ``ayuda`` las lista.
"""

from __future__ import annotations

import argparse
import copy
import hashlib
import hmac
import json
import queue
import re
import sys
import threading
import time
import uuid
from datetime import datetime, timedelta, timezone
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

HOST = "127.0.0.1"
FRONT = Path(__file__).resolve().parents[1]
SKINS = FRONT.parent / "skins"
FIXTURES = Path(__file__).resolve().parent / "fixtures"
TYPES = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".png": "image/png"}
SKIN_ID = re.compile(r"[a-z0-9_]{1,64}")
PNG = re.compile(r"[A-Za-z0-9_-]+\.png")
COOKIE = "cav3_stub"
MAX_BODY = 16 * 1024
HUMAN = "manual"
STATUSES = ("not_started", "pending", "in_progress", "permanent", "done", "cancel")
OFF_KANBAN = ("permanent", "cancel")
CREATE_FIELDS = {"title", "status", "engine", "projects", "tags", "next_action", "notes", "checklist"}
PATCH_FIELDS = CREATE_FIELDS | {"archived"}
KINDS = ("decide", "approve", "reply", "manual")
ACTIVITY = (("thinking", None), ("busy", "Read"), ("busy", "Edit"), ("blocked", None), ("busy", "Bash"), ("idle", None))
ISO = re.compile(r"\d{4}-\d\d-\d\dT[\d:.]+Z")
HELP = """Órdenes:
  actividad            un bot cambia de estado
  bot <bot_key> <estado>   pone ese estado (idle, thinking, busy, blocked)
  perder               un bot cambia, pero su evento no llega
  saltar               lo mismo y después otro cambio: salto de rev
  cortar [segundos]    no responde a nadie durante ese tiempo (30)
  fallar               la próxima escritura da un 503"""


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status, self.code, self.message = status, code, message


def stamp(when: datetime | None = None) -> str:
    return (when or datetime.now(timezone.utc)).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def shift(value, delta: timedelta):
    """Mueve todas las fechas para que los datos parezcan de ahora."""
    if isinstance(value, dict):
        return {key: shift(item, delta) for key, item in value.items()}
    if isinstance(value, list):
        return [shift(item, delta) for item in value]
    if isinstance(value, str) and ISO.fullmatch(value):
        return stamp(parse(value) + delta)
    return value


def is_text(low: int, high: int):
    return lambda value: isinstance(value, str) and low <= len(value) <= high


def is_list(rule):
    return lambda value: isinstance(value, list) and all(map(rule, value))


def is_shape(required: dict, optional: dict | None = None):
    """Objeto con esas claves y ninguna más, cada una con su regla."""
    rules = {**required, **(optional or {})}
    return lambda value: (
        isinstance(value, dict) and required.keys() <= value.keys() <= rules.keys()
        and all(rules[key](item) for key, item in value.items())
    )


is_action = is_shape(
    {"kind": lambda value: value in KINDS, "summary": lambda value: is_text(1, 200)(value) and not re.search(r"[\r\n]", value)},
    {
        "prompt": is_text(0, 4000), "link": is_text(1, 2000),
        "options": is_list(is_shape({"id": is_text(1, 64), "label": is_text(1, 200)})),
    },
)
is_checklist = is_list(is_shape({"id": is_text(1, 64), "text": is_text(1, 500), "done": lambda value: isinstance(value, bool)}))


def read_json(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def skin_folder(skin_id: str) -> Path | None:
    folder = SKINS / skin_id
    return folder if SKIN_ID.fullmatch(skin_id) and folder.is_dir() and not folder.is_symlink() else None


def list_skins() -> list[dict]:
    """Los paquetes de v3/skins, leídos cada vez: basta con añadir una carpeta."""
    folders = [folder for path in sorted(SKINS.glob("*")) if (folder := skin_folder(path.name))]
    packs = [(folder, read_json(folder / "skin.json")) for folder in folders]
    return [
        {"manifest": manifest, "has_tokens": (folder / "tokens.json").is_file()}
        for folder, manifest in packs if manifest.get("id") == folder.name
    ]


def skin_file(skin_id: str, name: str) -> Path | None:
    """Solo tokens.json y los PNG que el paquete declara."""
    folder = skin_folder(skin_id)
    if not folder:
        return None
    sheet, assets = read_json(folder / "skin.json").get("sheet"), read_json(folder / "tokens.json").get("assets")
    declared = [*(sheet.values() if isinstance(sheet, dict) else ()), *(assets.values() if isinstance(assets, dict) else ())]
    path = folder / name
    allowed = name == "tokens.json" or (PNG.fullmatch(name) and name in declared)
    return path if allowed and path.is_file() and not path.is_symlink() else None


class Board:
    """Hace de back: valida, calcula vínculos y WIP, sube ``rev`` y emite eventos."""

    def __init__(self, snapshot: dict):
        self.db = shift(snapshot, datetime.now(timezone.utc) - parse(snapshot["generated_at"]))
        self.lock = threading.RLock()
        self.streams: set[queue.Queue] = set()
        self.step = 0

    def emit(self, name: str, data) -> None:
        message = self.message(name, data)
        for stream in self.streams:
            stream.put(message)

    def message(self, name: str, data) -> bytes:
        body = json.dumps(data, ensure_ascii=False)
        return f"id: {self.db['rev']}\nevent: {name}\ndata: {body}\n\n".encode()

    def subscribe(self) -> queue.Queue:
        stream: queue.Queue = queue.Queue()
        with self.lock:
            stream.put(self.message("snapshot", self.snapshot()))
            self.streams.add(stream)
        return stream

    def snapshot(self) -> dict:
        with self.lock:
            return copy.deepcopy({**self.db, "generated_at": stamp()})

    # Lectura

    def task(self, task_id: str) -> dict:
        for task in self.db["tasks"]:
            if task["id"] == task_id:
                return task
        raise ApiError(404, "not_found", "la tarea ya no existe")

    def bot_of(self, binding: dict) -> dict | None:
        for bot in self.db["bots"]:
            if (bot["engine"], bot["session_id"]) == (binding["engine"], binding["session_id"]):
                return bot
        return None

    # Cálculo

    def rebuild_bindings(self) -> None:
        old = {binding["key"]: binding for binding in self.db["bindings"]}
        kept = [binding for binding in self.db["bindings"] if binding["session_id"]]
        bound = {binding["task_id"] for binding in kept}
        for task in self.db["tasks"]:
            if task["archived"] or task["status"] != "in_progress" or task["engine"] in (None, HUMAN) or task["id"] in bound:
                continue
            key = f"{task['id']}|{task['engine']}:-"
            kept.append(old.get(key) or {
                "key": key, "task_id": task["id"], "engine": task["engine"], "session_id": None,
                "level": "engine", "source": "rule", "created_at": stamp(),
            })
        self.db["bindings"] = kept

    def compute_wip(self) -> dict:
        db = self.db
        active = [t for t in db["tasks"] if not t["archived"] and t["status"] == "in_progress"]
        live = [b for b in db["bots"] if b["presence"] == "live"]
        links = [(link["task_id"], bot) for link in db["bindings"] if (bot := self.bot_of(link))]
        live_tasks = {task_id for task_id, bot in links if bot["presence"] == "live"}
        bound_tasks = {task_id for task_id, _ in links}
        bound_bots = {bot["bot_key"] for _, bot in links}
        by_project: dict[str | None, int] = {}
        for task in active:
            for project in [p["id"] for p in task["projects"]] or [None]:
                by_project[project] = by_project.get(project, 0) + 1
        mismatches = [
            {"kind": "in_progress_without_bot", "task_id": t["id"], "bot_key": None}
            for t in active if t["engine"] not in (None, HUMAN) and t["id"] not in bound_tasks
        ]
        for task_id, bot in links:
            task = self.task(task_id)
            if task["status"] != "in_progress":
                mismatches.append({"kind": "bot_on_inactive_task", "task_id": task_id, "bot_key": bot["bot_key"]})
            if task["engine"] != bot["engine"]:
                mismatches.append({"kind": "engine_differs", "task_id": task_id, "bot_key": bot["bot_key"]})
        return {
            "tasks_in_progress": len(active),
            "tasks_working_now": sum(t["id"] in live_tasks for t in active),
            "bots_live": len(live),
            "bots_stale": sum(b["presence"] == "stale" for b in db["bots"]),
            "bots_unbound": sum(b["bot_key"] not in bound_bots for b in live),
            "by_engine": {
                engine["id"]: {
                    "tasks_in_progress": sum(t["engine"] == engine["id"] for t in active),
                    "bots_live": sum(b["engine"] == engine["id"] for b in live),
                } for engine in db["engines"]
            },
            "by_project": [{"project_id": key, "tasks_in_progress": count} for key, count in by_project.items()],
            "mismatches": mismatches,
        }

    def publish(self, name: str | None = None, data=None) -> None:
        self.rebuild_bindings()
        self.db["wip"] = self.compute_wip()
        self.db["rev"] += 1
        if name:
            self.emit(name, data)
        self.emit("bindings", self.db["bindings"])
        self.emit("wip", self.db["wip"])

    # Escritura

    def check(self, body: dict, allowed: set[str]) -> None:
        def need(ok: bool, code: str, message: str) -> None:
            if not ok:
                raise ApiError(400, code, message)

        need(not set(body) - allowed, "unknown_field", "hay campos que no se admiten")
        if "title" in body:
            title = body["title"]
            need(isinstance(title, str) and title.strip() != "" and len(title) <= 500, "invalid_title", "el título debe tener entre 1 y 500 caracteres")
        need(body.get("status", STATUSES[0]) in STATUSES, "invalid_status", "el estado no existe")
        need(body.get("engine") in (None, *(e["id"] for e in self.db["engines"])), "invalid_engine", "ese motor no existe")
        need(isinstance(body.get("archived", False), bool), "invalid_archived", "archivar solo admite sí o no")
        tags = body.get("tags", [])
        need(isinstance(tags, list) and all(isinstance(t, str) and t for t in tags), "invalid_tags", "las etiquetas no son válidas")
        need(len(set(tags)) == len(tags), "invalid_tags", "hay etiquetas repetidas")
        projects = body.get("projects", [])
        need(isinstance(projects, list) and all(isinstance(p, dict) for p in projects), "invalid_projects", "los proyectos no son válidos")
        action, notes = body.get("next_action"), body.get("notes")
        need(action is None or is_action(action), "invalid_next_action", "lo que se pide no es válido")
        need(notes is None or is_text(0, 20000)(notes), "invalid_notes", "las notas no son válidas")
        need(is_checklist(body.get("checklist", [])), "invalid_checklist", "la lista no es válida")

    def resolve_project(self, ref: dict) -> dict:
        known = [p for t in self.db["tasks"] for p in t["projects"]]
        if ref.get("id"):
            found = next((p for p in known if p["id"] == ref["id"]), None)
            if not found:
                raise ApiError(400, "invalid_project", "ese proyecto no existe")
            return dict(found)
        title = ref.get("title")
        if not isinstance(title, str) or not title.strip():
            raise ApiError(400, "invalid_project", "el proyecto necesita un nombre")
        same = next((p for p in known if (p["title"] or "").lower() == title.strip().lower()), None)
        return dict(same or {"id": str(uuid.uuid4()), "title": title.strip()})

    def assign(self, task: dict, body: dict) -> dict:
        fields = dict(body)
        if "title" in body:
            fields["title"] = body["title"].strip()
        if "projects" in body:
            fields["projects"] = [self.resolve_project(ref) for ref in body["projects"]]
        task.update(fields)
        for key in ("next_action", "notes", "checklist"):
            if task.get(key) in (None, []):
                task.pop(key, None)
        task["on_kanban"] = task["status"] not in OFF_KANBAN
        task["last_edited_at"] = stamp()
        return task

    def create(self, body: dict) -> dict:
        self.check(body, CREATE_FIELDS)
        if "title" not in body:
            raise ApiError(400, "invalid_title", "falta el título")
        task = self.assign({
            "id": str(uuid.uuid4()), "source": "local", "title": "", "ai_board": True, "engine": None,
            "status": STATUSES[0], "on_kanban": True, "archived": False, "projects": [], "tags": [], "url": None,
        }, body)
        self.db["tasks"].append(task)
        self.publish("task.upsert", task)
        return task

    def patch(self, task_id: str, body: dict) -> dict:
        task = self.task(task_id)
        if task["source"] == "notion" and self.db["sync"]["source"] == "notion":
            raise ApiError(409, "managed_by_connector", "esta tarea se edita en Notion")
        self.check(body, PATCH_FIELDS)
        self.assign(task, body)
        self.publish("task.upsert", task)
        return task

    def archive(self, task_id: str) -> None:
        task = self.task(task_id)
        if task["source"] == "notion" and self.db["sync"]["source"] == "notion":
            raise ApiError(409, "managed_by_connector", "esta tarea se edita en Notion")
        task.update(archived=True, last_edited_at=stamp())
        self.db["bindings"] = [b for b in self.db["bindings"] if b["task_id"] != task_id]
        self.publish("task.remove", {"task_id": task_id})

    def unbind(self, engine: str, session_id: str) -> None:
        self.db["bindings"] = [b for b in self.db["bindings"] if (b["engine"], b["session_id"]) != (engine, session_id)]
        self.publish()

    def bind(self, engine: str, session_id: str, body: dict) -> None:
        if set(body) != {"task_id"}:
            raise ApiError(400, "unknown_field", "solo se admite task_id")
        self.task(body["task_id"])
        if not self.bot_of({"engine": engine, "session_id": session_id}):
            raise ApiError(404, "not_found", "ese bot ya no existe")
        self.db["bindings"] = [b for b in self.db["bindings"] if (b["engine"], b["session_id"]) != (engine, session_id)]
        self.db["bindings"].append({
            "key": f"{body['task_id']}|{engine}:{session_id}", "task_id": body["task_id"], "engine": engine,
            "session_id": session_id, "level": "explicit", "source": "ui", "created_at": stamp(),
        })
        self.publish()

    # Simulación

    def set_bot(self, bot_key: str, status: str, tool: str | None = None, silent: bool = False) -> None:
        with self.lock:
            bot = next((b for b in self.db["bots"] if b["bot_key"] == bot_key), None)
            if not bot or status not in {name for name, _ in ACTIVITY}:
                print("Ese bot o ese estado no existe.", flush=True)
                return
            bot.update(status=status, tool=tool, last_signal_at=stamp())
            self.db["rev"] += 1
            if not silent:
                self.emit("bot.upsert", bot)

    def activity(self, silent: bool = False) -> None:
        with self.lock:
            live = [b["bot_key"] for b in self.db["bots"] if b["presence"] == "live"]
            if live:
                status, tool = ACTIVITY[(self.step + self.step // len(live)) % len(ACTIVITY)]
                self.set_bot(live[self.step % len(live)], status, tool, silent)
                self.step += 1


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, port: int, board: Board, token: str):
        super().__init__((HOST, port), Handler)
        self.board = board
        self.token = token
        self.cookie = self.derive("cookie")
        self.csrf = self.derive("csrf")
        self.cut_until = 0.0
        self.fail_next = False
        self.files = {
            path.relative_to(FRONT).as_posix(): path
            for path in FRONT.rglob("*") if path.is_file() and path.suffix in TYPES
        }

    def derive(self, purpose: str) -> str:
        """La sesión sale del token, así sobrevive a un reinicio del servidor."""
        return hmac.new(self.token.encode(), purpose.encode(), hashlib.sha256).hexdigest()

    @property
    def is_cut(self) -> bool:
        return time.monotonic() < self.cut_until

    def cut(self, seconds: float) -> None:
        self.cut_until = time.monotonic() + seconds
        with self.board.lock:
            for stream in self.board.streams:
                stream.put(None)

    def handle_error(self, request, client_address) -> None:
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


class Handler(BaseHTTPRequestHandler):
    server: Server
    protocol_version = "HTTP/1.1"
    ping_every = 15

    def log_message(self, *args) -> None:
        """Sin registro: ni rutas ni cuerpos."""

    def reply(self, status: int, body: bytes = b"", kind: str = "application/json", **headers: str) -> None:
        self.send_response(status)
        if status != 204:
            self.send_header("Content-Type", kind if kind == "image/png" else f"{kind}; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in headers.items():
            self.send_header(name.replace("_", "-"), value)
        self.end_headers()
        self.wfile.write(body)

    def reply_json(self, status: int, data) -> None:
        self.reply(status, json.dumps(data, ensure_ascii=False).encode())

    def body(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            self.close_connection = True
            raise ApiError(413, "too_large", "el cambio pasa de 16 KB")
        raw = self.rfile.read(length)
        if not raw:
            return {}
        try:
            data = json.loads(raw)
        except ValueError:
            data = None
        if not isinstance(data, dict):
            raise ApiError(400, "invalid_json", "el cuerpo no es un objeto JSON")
        return data

    def has_session(self) -> bool:
        cookie = SimpleCookie(self.headers.get("Cookie", "")).get(COOKIE)
        return bool(cookie) and hmac.compare_digest(cookie.value.encode(), self.server.cookie.encode())

    def route(self) -> None:
        if self.server.is_cut:
            self.close_connection = True
            return
        path = unquote(urlsplit(self.path).path).lstrip("/")
        try:
            body = self.body()
            if path.startswith("api/"):
                self.api(self.command, path.split("/")[1:], body)
            elif self.command == "GET" and (file := self.server.files.get(path or "index.html")):
                self.reply(200, file.read_bytes(), TYPES[file.suffix])
            elif self.command == "GET" and path.startswith("skins/") and path.count("/") == 2 and (file := skin_file(*path.split("/")[1:])):
                self.reply(200, file.read_bytes(), TYPES[file.suffix])
            else:
                raise ApiError(404, "not_found", "no existe")
        except ApiError as error:
            self.reply_json(error.status, {"status": error.status, "code": error.code, "message": error.message})

    do_GET = do_POST = do_PATCH = do_PUT = do_DELETE = route

    def api(self, method: str, parts: list[str], body: dict) -> None:
        server, board = self.server, self.server.board
        if (method, parts) == ("POST", ["pair"]):
            if not hmac.compare_digest(str(body.get("token", "")).encode(), server.token.encode()):
                raise ApiError(401, "bad_token", "ese enlace no vale")
            self.reply(204, Set_Cookie=f"{COOKIE}={server.cookie}; Path=/; HttpOnly; SameSite=Strict")
            return
        if not self.has_session():
            raise ApiError(401, "unpaired", "falta emparejar")
        if method == "GET":
            self.read(parts)
            return
        if not hmac.compare_digest(self.headers.get("X-CAV3-CSRF", "").encode("latin-1"), server.csrf.encode()):
            raise ApiError(403, "bad_csrf", "falta la cabecera de la sesión")
        if not self.headers.get("Content-Type", "").startswith("application/json"):
            raise ApiError(415, "not_json", "se espera JSON")
        if server.fail_next:
            server.fail_next = False
            raise ApiError(503, "unavailable", "fallo pedido desde el teclado")
        with board.lock:
            match method, parts:
                case "POST", ["tasks"]:
                    status, data = 201, copy.deepcopy(board.create(body))
                case "PATCH", ["tasks", task_id]:
                    status, data = 200, copy.deepcopy(board.patch(task_id, body))
                case "DELETE", ["tasks", task_id]:
                    status, data = 204, board.archive(task_id)
                case "PUT", ["bindings", engine, session_id]:
                    status, data = 204, board.bind(engine, session_id, body)
                case "DELETE", ["bindings", engine, session_id]:
                    status, data = 204, board.unbind(engine, session_id)
                case _:
                    raise ApiError(404, "not_found", "no existe")
        if data is None:
            self.reply(status)
        else:
            self.reply_json(status, data)

    def read(self, parts: list[str]) -> None:
        match parts:
            case ["session"]:
                self.reply_json(200, {"csrf": self.server.csrf})
            case ["snapshot"]:
                self.reply_json(200, self.server.board.snapshot())
            case ["skins"]:
                self.reply_json(200, {"skins": list_skins()})
            case ["events"]:
                self.stream()
            case _:
                raise ApiError(404, "not_found", "no existe")

    def stream(self) -> None:
        board = self.server.board
        self.close_connection = True
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        mine = board.subscribe()
        try:
            while True:
                try:
                    message = mine.get(timeout=self.ping_every)
                except queue.Empty:
                    message = b"event: ping\ndata: {}\n\n"
                if message is None:
                    return
                self.wfile.write(message)
        except OSError:
            pass
        finally:
            with board.lock:
                board.streams.discard(mine)


def obey(server: Server, line: str) -> None:
    match line.split():
        case []:
            pass
        case ["actividad"]:
            server.board.activity()
        case ["bot", key, status]:
            server.board.set_bot(key, status)
        case ["perder"]:
            server.board.activity(silent=True)
        case ["saltar"]:
            server.board.activity(silent=True)
            server.board.activity()
        case ["cortar"]:
            server.cut(30)
        case ["cortar", seconds] if seconds.isdigit():
            server.cut(int(seconds))
        case ["fallar"]:
            server.fail_next = True
        case _:
            print(HELP, flush=True)


def keep_busy(board: Board, every: float) -> None:
    while True:
        time.sleep(every)
        board.activity()


def main() -> None:
    names = sorted(path.name.split(".")[1] for path in FIXTURES.glob("snapshot.*.json"))
    parser = argparse.ArgumentParser(description="Servidor de pruebas del tablero (datos inventados).")
    parser.add_argument("--port", type=int, default=47801)
    parser.add_argument("--fixture", choices=names, default="daily")
    parser.add_argument("--token", default="demo", help="código del enlace; si cambia, hay que volver a emparejar")
    parser.add_argument("--activity", type=float, metavar="SEGUNDOS", help="un bot cambia de estado cada tanto")
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    snapshot = json.loads((FIXTURES / f"snapshot.{args.fixture}.json").read_text(encoding="utf-8"))
    server = Server(args.port, Board(snapshot), args.token)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    if args.activity:
        threading.Thread(target=keep_busy, args=(server.board, args.activity), daemon=True).start()
    print(f"Tablero de pruebas: http://{HOST}:{server.server_port}/#{args.token}\nCtrl+C para parar; escribe «ayuda» para ver las órdenes.", flush=True)
    try:
        for line in sys.stdin:
            obey(server, line)
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
