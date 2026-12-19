"""LITE.login: Bitbucket sign-in for the lite panel's git sync: email + API token checked against a fake Bitbucket
API, kept only by git's credential helper (a temp ``store`` file here), used by the sync over HTTP, cleared on logout.
Temp HOME and git config, a fake API and a fake git HTTP server: no real Bitbucket, credential store or token."""

import base64
import http.client
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from dashboard_lite import login, server, sync  # noqa: E402

FIXTURE = ROOT / "tests" / "fixtures" / "lite_vault"
EMAIL = "mira@example.invalid"
TOKEN = "ATATT3xFakeLanternToken0123456789"
NOSCOPE = "ATATT3xFakeNoScopeToken0123456789"
NAME = "Mira Lanternwright"


def git(cwd, *args):
    done = subprocess.run(["git", *args], cwd=str(cwd), capture_output=True, text=True, shell=False, check=False)
    if done.returncode:
        raise AssertionError(f"git {args[0]}: {done.stderr.strip()}")
    return done.stdout.strip()


def basic(user, password):
    return "Basic " + base64.b64encode(f"{user}:{password}".encode()).decode()


class FakeBitbucket(BaseHTTPRequestHandler):
    """GET /2.0/user: 200 for the made-up pair, 403 for the token without the user scope, 401 otherwise."""

    def log_message(self, *args):
        pass

    def do_GET(self):
        auth = self.headers.get("Authorization", "")
        if self.path != "/2.0/user" or auth not in (basic(EMAIL, TOKEN), basic(EMAIL, NOSCOPE)):
            code, body = 401, {"type": "error"}
        elif auth == basic(EMAIL, NOSCOPE):
            code, body = 403, {"type": "error"}
        else:
            code, body = 200, {"display_name": NAME, "nickname": "mira-l"}
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


class FakeGitHttp(BaseHTTPRequestHandler):
    """``git http-backend`` behind Basic auth: only the static API-token user with the made-up token gets in."""

    def log_message(self, *args):
        pass

    def do_GET(self):
        self.cgi()

    def do_POST(self):
        self.cgi()

    def cgi(self):
        if self.headers.get("Authorization", "") != basic(login.STATIC_USER, TOKEN):
            self.server.denied += 1
            self.send_response(401)
            self.send_header("WWW-Authenticate", 'Basic realm="fake"')
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        self.server.granted += 1
        path, _, query = self.path.partition("?")
        size = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(size) if size else b""
        env = dict(os.environ, GIT_PROJECT_ROOT=str(self.server.root), GIT_HTTP_EXPORT_ALL="1", PATH_INFO=path,
                   QUERY_STRING=query, REQUEST_METHOD=self.command, CONTENT_LENGTH=str(len(body)),
                   CONTENT_TYPE=self.headers.get("Content-Type", ""), REMOTE_USER="keeper", REMOTE_ADDR="127.0.0.1",
                   HTTP_CONTENT_ENCODING=self.headers.get("Content-Encoding", ""),
                   GIT_PROTOCOL=self.headers.get("Git-Protocol", ""))
        out = subprocess.run(["git", "http-backend"], input=body, env=env, capture_output=True, check=False).stdout
        sep = b"\r\n\r\n" if b"\r\n\r\n" in out else b"\n\n"
        head, _, payload = out.partition(sep)
        status, headers = 200, []
        for line in head.decode("latin-1").splitlines():
            key, _, value = line.partition(":")
            if key.lower() == "status":
                status = int(value.split()[0])
            elif key:
                headers.append((key, value.strip()))
        self.send_response(status)
        for key, value in headers:
            self.send_header(key, value)
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def serve(handler, **attrs):
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    for key, value in attrs.items():
        setattr(httpd, key, value)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


@unittest.skipUnless(shutil.which("git"), "git is not installed")
class LoginEnv(unittest.TestCase):
    """A temp HOME whose only git credential helper is ``store`` on a temp file; a fake Bitbucket API."""

    helper = True

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.creds = self.tmp / "creds"
        gitconfig = self.tmp / "gitconfig"
        gitconfig.write_text("", encoding="utf-8")
        home = self.tmp / "home"
        home.mkdir()
        env = {"HOME": str(home), "USERPROFILE": str(home), "XDG_CONFIG_HOME": str(home),
               "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": str(gitconfig), "GIT_TERMINAL_PROMPT": "0"}
        patcher = mock.patch.dict(os.environ, env)
        patcher.start()
        self.addCleanup(patcher.stop)
        if self.helper:
            git(self.tmp, "config", "--global", "credential.helper", f'store --file="{self.creds.as_posix()}"')
        helpers = subprocess.run(["git", "config", "--show-origin", "--get-all", "credential.helper"],
                                 cwd=str(self.tmp), capture_output=True, text=True, check=False).stdout.splitlines()
        self.assertEqual(len(helpers), 1 if self.helper else 0, "only the temp helper may be reachable")
        if self.helper:
            self.assertIn(self.creds.as_posix(), helpers[0])
        api = serve(FakeBitbucket)
        self.addCleanup(api.server_close)
        self.addCleanup(api.shutdown)
        self.api = f"http://127.0.0.1:{api.server_address[1]}/2.0"
        self.config = self.tmp / "appdata" / login.CONFIG_NAME
        self.remote = "https://bitbucket.org/lantern-guild/vault.git"

    def keeper(self):
        return login.Login(self.config, api=self.api, remote_url=lambda: self.remote, cwd=self.tmp)

    def stored(self):
        return self.creds.read_text(encoding="utf-8") if self.creds.exists() else ""

    def everything_written(self):
        return "".join(p.read_text(encoding="utf-8", errors="replace") for p in self.tmp.rglob("*")
                       if p.is_file() and p != self.creds and ".git" not in p.parts)


class Login(LoginEnv):
    def test_login_saves_through_the_helper_only(self):
        status = self.keeper().sign_in(EMAIL, TOKEN)
        self.assertEqual(status, {"state": "on", "name": NAME})
        self.assertIn(TOKEN, self.stored())
        self.assertIn(login.STATIC_USER, self.stored())
        self.assertTrue(self.config.exists())
        self.assertNotIn(TOKEN, self.everything_written())
        self.assertEqual(self.keeper().status(), {"state": "on", "name": NAME})

    def test_the_remote_username_is_kept(self):
        self.remote = "https://mira-l@bitbucket.org/lantern-guild/vault.git"
        self.keeper().sign_in(EMAIL, TOKEN)
        self.assertIn(f"https://mira-l:{TOKEN}@bitbucket.org", self.stored())

    def test_bad_token_notice(self):
        with self.assertRaises(login.LoginError) as caught:
            self.keeper().sign_in(EMAIL, "ATATT3xWrong")
        self.assertEqual(caught.exception.code, "bad")
        self.assertIn("token", caught.exception.notice)
        self.assertEqual(self.stored(), "")
        self.assertFalse(self.config.exists())

    def test_missing_scope_notice(self):
        with self.assertRaises(login.LoginError) as caught:
            self.keeper().sign_in(EMAIL, NOSCOPE)
        self.assertEqual(caught.exception.code, "scope")
        self.assertIn("read:user", caught.exception.notice)
        self.assertEqual(self.stored(), "")

    def test_bitbucket_unreachable(self):
        keeper = login.Login(self.config, api="http://127.0.0.1:9/2.0", remote_url=lambda: self.remote, cwd=self.tmp)
        with self.assertRaises(login.LoginError) as caught:
            keeper.sign_in(EMAIL, TOKEN)
        self.assertEqual(caught.exception.code, "offline")
        self.assertEqual(self.stored(), "")

    def test_hostile_input_never_reaches_git(self):
        for email, token in [("", TOKEN), (EMAIL, ""), ("mira\n@example.invalid", TOKEN), (EMAIL, TOKEN + "\nhost=x"),
                             (EMAIL, "two words"), ("no-at-sign", TOKEN), (EMAIL, "x" * 2000), (7, TOKEN)]:
            with self.assertRaises(login.LoginError) as caught:
                self.keeper().sign_in(email, token)
            self.assertEqual(caught.exception.code, "input")
        self.assertEqual(self.stored(), "")

    def test_logout_clears(self):
        self.keeper().sign_in(EMAIL, TOKEN)
        self.assertEqual(self.keeper().sign_out(), {"state": "off", "name": ""})
        self.assertNotIn(TOKEN, self.stored())
        self.assertFalse(self.config.exists())
        self.assertEqual(self.keeper().status()["state"], "off")

    def test_targets(self):
        self.assertEqual(login.target("https://mira-l@bitbucket.org/g/v.git"), ("https", "bitbucket.org", "mira-l"))
        self.assertEqual(login.target("https://bitbucket.org/g/v.git"), ("https", "bitbucket.org", login.STATIC_USER))
        self.assertEqual(login.target("git@bitbucket.org:g/v.git"), ("https", "bitbucket.org", login.STATIC_USER))
        self.assertEqual(login.target(""), ("https", "bitbucket.org", login.STATIC_USER))
        self.assertEqual(login.target("http://127.0.0.1:8123/v.git"), ("http", "127.0.0.1:8123", login.STATIC_USER))


class NoHelper(LoginEnv):
    helper = False

    def test_no_credential_helper_saves_nothing(self):
        with self.assertRaises(login.LoginError) as caught:
            self.keeper().sign_in(EMAIL, TOKEN)
        self.assertEqual(caught.exception.code, "helper")
        self.assertFalse(self.config.exists())
        self.assertNotIn(TOKEN, self.everything_written())


class LoginRoutes(LoginEnv):
    def setUp(self):
        super().setUp()
        self.httpd = server.make_server(FIXTURE, port=0, login=self.keeper())
        self.port = self.httpd.server_address[1]
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.addCleanup(self.httpd.server_close)
        self.addCleanup(self.httpd.shutdown)
        self.bodies = []

    def ask(self, method, path, body=None, headers=None, token=True, csrf=True):
        sent = {"Host": f"127.0.0.1:{self.port}"}
        if token:
            sent["X-Lite-Token"] = self.httpd.token
        if body is not None:
            sent["Content-Type"] = "application/json"
            if csrf:
                sent["X-Lite-CSRF"] = self.httpd.csrf
        sent.update(headers or {})
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            conn.request(method, path, body=body, headers=sent)
            reply = conn.getresponse()
            data = reply.read()
            self.bodies.append(data)
            return reply.status, data
        finally:
            conn.close()

    def login_body(self, token=TOKEN):
        return json.dumps({"email": EMAIL, "token": token})

    def test_login_wants_token_and_csrf(self):
        self.assertEqual(self.ask("POST", "/api/login", self.login_body(), token=False)[0], 401)
        self.assertEqual(self.ask("POST", "/api/login", self.login_body(), csrf=False)[0], 403)
        self.assertEqual(self.ask("POST", "/api/login", self.login_body(),
                                  {"Origin": "http://evil.example"})[0], 403)
        self.assertEqual(self.ask("POST", "/api/logout", "{}", token=False)[0], 401)
        self.assertEqual(self.ask("POST", "/api/logout", "{}", csrf=False)[0], 403)
        self.assertEqual(self.stored(), "")

    def test_login_body_is_capped(self):
        code, _ = self.ask("POST", "/api/login", "{}", {"Content-Length": str(server.MAX_BODY + 1)})
        self.assertEqual(code, 413)

    def test_login_logout_round_trip_never_echoes_the_token(self):
        self.assertEqual(json.loads(self.ask("GET", "/api/login")[1]), {"state": "off", "name": ""})
        code, body = self.ask("POST", "/api/login", self.login_body())
        self.assertEqual((code, json.loads(body)), (200, {"state": "on", "name": NAME}))
        self.assertEqual(json.loads(self.ask("GET", "/api/tasks")[1])["login"], {"state": "on", "name": NAME})
        self.ask("GET", "/api/login")
        self.ask("GET", "/api/sync")
        code, body = self.ask("POST", "/api/logout", "{}")
        self.assertEqual((code, json.loads(body)["state"]), (200, "off"))
        self.assertNotIn(TOKEN, self.stored())
        self.assertTrue(all(TOKEN.encode() not in b for b in self.bodies))

    def test_bad_token_gives_a_spanish_notice(self):
        code, body = self.ask("POST", "/api/login", self.login_body("ATATT3xWrong"))
        data = json.loads(body)
        self.assertEqual((code, data["error"]), (400, "bad"))
        self.assertIn("token", data["notice"])
        self.assertNotIn(b"ATATT3xWrong", body)

    def test_hostile_json(self):
        for body in ["[]", "nope", json.dumps({"email": EMAIL}), json.dumps({"email": EMAIL, "token": ["x"]})]:
            code, reply = self.ask("POST", "/api/login", body)
            self.assertEqual((code, json.loads(reply)["error"]), (400, "input"))


class SyncWithLogin(LoginEnv):
    """The sync's fetch/push over HTTP reach the git server only through the stored credential."""

    def setUp(self):
        super().setUp()
        root = self.tmp / "srv"
        bare = root / "shared.git"
        git(self.tmp, "init", "-q", "--bare", "-b", "main", str(bare))
        seed = self.tmp / "seed"
        git(self.tmp, "clone", "-q", str(bare), str(seed))
        (seed / "note.md").write_text("hello\n", encoding="utf-8")
        for key, value in [("user.name", "Test Keeper"), ("user.email", "keeper@example.invalid"),
                           ("commit.gpgsign", "false")]:
            git(seed, "config", key, value)
        git(seed, "add", "-A")
        git(seed, "commit", "-q", "-m", "seed")
        git(seed, "push", "-q", "origin", "HEAD:main")
        self.mine = self.tmp / "mine"
        git(self.tmp, "clone", "-q", str(bare), str(self.mine))
        for key, value in [("user.name", "Test Keeper"), ("user.email", "keeper@example.invalid"),
                           ("commit.gpgsign", "false")]:
            git(self.mine, "config", key, value)
        self.git_http = serve(FakeGitHttp, root=root, denied=0, granted=0)
        self.addCleanup(self.git_http.server_close)
        self.addCleanup(self.git_http.shutdown)
        self.remote = f"http://127.0.0.1:{self.git_http.server_address[1]}/shared.git"
        git(self.mine, "remote", "set-url", "origin", self.remote)
        self.bare = bare
        self.seed = seed

    def syncer(self):
        return sync.Syncer(self.mine, sync.Config())

    def test_sync_uses_the_stored_credential(self):
        self.keeper().sign_in(EMAIL, TOKEN)
        (self.seed / "note.md").write_text("hello\nfrom the other bot\n", encoding="utf-8")
        git(self.seed, "commit", "-q", "-am", "theirs")
        git(self.seed, "push", "-q", "origin", "HEAD:main")
        status = self.syncer().cycle()
        self.assertEqual(status["state"], "ok")
        self.assertEqual(git(self.bare, "rev-parse", "main"), git(self.mine, "rev-parse", "HEAD"))
        self.assertGreater(self.git_http.granted, 0)
        self.assertNotIn(TOKEN, git(self.mine, "config", "--list"))

    def test_auth_failure_asks_to_sign_in_without_backoff(self):
        syncer = self.syncer()
        for _ in range(4):
            status = syncer.cycle()
        self.assertEqual(status["state"], "auth")
        self.assertEqual(status["failures"], 0)
        self.assertEqual(syncer.next_delay(), sync.DEFAULT_INTERVAL_MIN * 60)
        self.assertTrue(status["notice"])
        self.assertGreater(self.git_http.denied, 0)

    def test_after_login_the_next_cycle_syncs(self):
        syncer = self.syncer()
        self.assertEqual(syncer.cycle()["state"], "auth")
        self.keeper().sign_in(EMAIL, TOKEN)
        self.assertEqual(syncer.cycle()["state"], "ok")

    def test_remote_url_feeds_the_login_target(self):
        self.assertEqual(login.target(self.syncer().remote_url())[1], f"127.0.0.1:{self.git_http.server_address[1]}")


if __name__ == "__main__":
    unittest.main()
