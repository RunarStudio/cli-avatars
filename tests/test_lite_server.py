"""LITE.1: the lite panel's server binds 127.0.0.1, wants its per-run token, checks CSRF and body size on POST and
serves only its own files and rooms."""

import http.client
import json
import sys
import threading
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from dashboard_lite import server  # noqa: E402

FIXTURE = ROOT / "tests" / "fixtures" / "lite_vault"


class Served(unittest.TestCase):
    syncer = None

    @classmethod
    def setUpClass(cls):
        cls.httpd = server.make_server(FIXTURE, port=0, syncer=cls.syncer)
        cls.port = cls.httpd.server_address[1]
        cls.token = cls.httpd.token
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()

    def ask(self, method, path, headers=None, body=None, token=True):
        sent = {"Host": f"127.0.0.1:{self.port}"}
        if token:
            sent["X-Lite-Token"] = self.token
        sent.update(headers or {})
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        try:
            conn.request(method, path, body=body, headers=sent)
            reply = conn.getresponse()
            return reply.status, dict(reply.getheaders()), reply.read()
        finally:
            conn.close()


class LiteServer(Served):
    def test_binds_loopback_only(self):
        self.assertEqual(self.httpd.server_address[0], "127.0.0.1")
        self.assertIn(f"127.0.0.1:{self.port}/#", server.url(self.httpd))
        self.assertTrue(server.url(self.httpd).endswith(self.token))

    def test_a_token_per_run(self):
        other = server.make_server(FIXTURE, port=0)
        try:
            self.assertNotEqual(other.token, self.token)
            self.assertGreaterEqual(len(other.token), 32)
        finally:
            other.server_close()

    def test_api_wants_the_token(self):
        self.assertEqual(self.ask("GET", "/api/tasks", token=False)[0], 401)
        self.assertEqual(self.ask("GET", "/api/tasks", {"X-Lite-Token": "nope"}, token=False)[0], 401)
        self.assertEqual(self.ask("GET", f"/api/tasks?t={self.token}", token=False)[0], 401)

    def test_a_foreign_host_is_refused(self):
        self.assertEqual(self.ask("GET", "/api/tasks", {"Host": "evil.example"})[0], 403)
        self.assertEqual(self.ask("GET", "/", {"Host": f"evil.example:{self.port}"})[0], 403)

    def test_list_groups_and_flags(self):
        status, headers, body = self.ask("GET", "/api/tasks")
        self.assertEqual(status, 200)
        self.assertIn("no-store", headers.get("Cache-Control", ""))
        data = json.loads(body)
        self.assertTrue(data["read_at"])
        self.assertTrue(data["csrf"])
        rows = {t["rel"]: t for t in data["tasks"]}
        self.assertTrue(rows["1-Projects/lantern-garden"]["needs_you"])
        self.assertEqual(rows["1-Projects/lantern-garden"]["para"], "1-Projects")
        self.assertTrue(rows["1-Projects/half-written"]["error"])
        self.assertNotIn("body", rows["1-Projects/lantern-garden"])

    def test_detail_and_unknown_rooms(self):
        status, _, body = self.ask("GET", "/api/task?rel=1-Projects/lantern-garden")
        self.assertEqual(status, 200)
        data = json.loads(body)
        self.assertEqual(data["id"], "LG-01")
        self.assertTrue(data["chat"])
        for rel in ("1-Projects/nope", "../tests", "..%2F..%2Fdashboard_lite", "%2Fetc%2Fpasswd", ""):
            with self.subTest(rel=rel):
                self.assertEqual(self.ask("GET", f"/api/task?rel={rel}")[0], 404)

    def test_hostile_text_is_json_data(self):
        data = json.loads(self.ask("GET", "/api/task?rel=1-Projects/odd-signs")[2])
        self.assertIn("<img src=x onerror=alert(1)>", data["title"])

    def test_page_and_static_files_only(self):
        status, headers, body = self.ask("GET", "/", token=False)
        self.assertEqual(status, 200)
        self.assertIn("default-src 'self'", headers["Content-Security-Policy"])
        self.assertIn(b"<!doctype html>", body.lower())
        self.assertEqual(self.ask("GET", "/lite.js", token=False)[0], 200)
        for path in ("/../server.py", "/%2e%2e/server.py", "/static/../server.py", "/server.py", "/..%5cserver.py",
                     "//etc/passwd", "/static/lite.js/../../server.py"):
            with self.subTest(path=path):
                self.assertEqual(self.ask("GET", path, token=False)[0], 404)

    def test_post_wants_csrf(self):
        csrf = json.loads(self.ask("GET", "/api/tasks")[2])["csrf"]
        json_type = {"Content-Type": "application/json"}
        self.assertEqual(self.ask("POST", "/api/answer", json_type, b"{}")[0], 403)
        self.assertEqual(self.ask("POST", "/api/answer", {**json_type, "X-Lite-CSRF": "bad"}, b"{}")[0], 403)
        self.assertEqual(self.ask("POST", "/api/answer", {**json_type, "X-Lite-CSRF": csrf,
                                                          "Origin": "http://evil.example"}, b"{}")[0], 403)
        self.assertEqual(self.ask("POST", "/api/answer", {"Content-Type": "text/plain", "X-Lite-CSRF": csrf},
                                  b"{}")[0], 415)
        self.assertEqual(self.ask("POST", "/api/answer", {**json_type, "X-Lite-CSRF": csrf}, b"{}", token=False)[0],
                         401)

    def test_post_body_is_capped(self):
        csrf = json.loads(self.ask("GET", "/api/tasks")[2])["csrf"]
        sent = {"Content-Type": "application/json", "X-Lite-CSRF": csrf,
                "Origin": f"http://127.0.0.1:{self.port}"}
        self.assertEqual(self.ask("POST", "/api/answer", sent, b"x" * (server.MAX_BODY + 1))[0], 413)
        self.assertEqual(self.ask("POST", "/api/answer", {**sent, "Content-Length": "-1"}, b"")[0], 400)
        # no answer route yet (increment 3)
        self.assertEqual(self.ask("POST", "/api/answer", sent, b"{}")[0], 404)

    def test_sync_off_without_a_syncer(self):
        data = json.loads(self.ask("GET", "/api/sync")[2])
        self.assertEqual(data["state"], "off")
        self.assertEqual(json.loads(self.ask("GET", "/api/tasks")[2])["sync"]["state"], "off")
        self.assertEqual(self.ask("GET", "/api/sync", token=False)[0], 401)


class FakeSyncer:
    def __init__(self):
        self.calls = []

    def status(self):
        return {"state": "offline", "last_sync": "", "pending": 2, "notice": ""}

    def cycle(self, manual=False):
        self.calls.append(manual)
        return {**self.status(), "state": "ok", "pending": 0}


class LiteServerSync(Served):
    syncer = FakeSyncer()

    def test_badge_reads_status_without_a_cycle(self):
        data = json.loads(self.ask("GET", "/api/sync")[2])
        self.assertEqual((data["state"], data["pending"]), ("offline", 2))
        self.assertEqual(json.loads(self.ask("GET", "/api/tasks")[2])["sync"]["pending"], 2)
        self.assertNotIn(False, self.syncer.calls)

    def test_refresh_runs_one_manual_cycle_behind_the_guards(self):
        csrf = json.loads(self.ask("GET", "/api/tasks")[2])["csrf"]
        sent = {"Content-Type": "application/json", "X-Lite-CSRF": csrf}
        self.assertEqual(self.ask("POST", "/api/sync", {**sent, "X-Lite-CSRF": "bad"}, b"{}")[0], 403)
        self.assertEqual(self.ask("POST", "/api/sync", sent, b"{}", token=False)[0], 401)
        self.assertEqual(self.syncer.calls, [])
        status, _, body = self.ask("POST", "/api/sync", sent, b"{}")
        self.assertEqual((status, json.loads(body)["state"]), (200, "ok"))
        self.assertEqual(self.syncer.calls, [True])


if __name__ == "__main__":
    unittest.main()
