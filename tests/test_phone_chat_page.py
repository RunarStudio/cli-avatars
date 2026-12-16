"""CHAT-MOBILE.7: the phone's own task chat page (``/chat``) over ``ChatViewModel`` events, behind ``chat.bubbles``.

History, the live reply over the SSE channel, Send through the phone's send path (the desktop Enter's context and
digest rule when ``chat.index`` is on) and the read-only «using» line. Same guards as every phone route: the pairing
cookie, CSRF, body cap, ``web.allow_writes``. Hostile chat text comes back redacted, paths hashed, and the page only
ever sets it as text. A fake ``claude`` answers (no real CLI, network or key).
"""

import http.client
import json
import re
import sys
import time
import unittest.mock
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))

from chat_context.store import ChatStore, Entry  # noqa: E402
from registry.facade import Registry  # noqa: E402
from test_phone_writes import _Writes  # noqa: E402
from webui import auth, server  # noqa: E402

HOSTILE = ("<img src=x onerror=alert(1)><script>alert('pwned')</script> see /home/keeper/vault/plan.md "
           "token sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789")
STATIC = ROOT / "webui" / "static"


class _Page(_Writes):
    flags = {"bubbles": True, "index": True}

    def setUp(self):
        super().setUp()
        config = Path(self._tmp.name) / "config.json"
        config.write_text(json.dumps({"chat": self.flags}), encoding="utf-8")
        patch = unittest.mock.patch("cli_avatars.paths.CONFIG_PATH", config)
        patch.start()
        self.addCleanup(patch.stop)
        self.reg = Registry(self.dir)
        self.card = self.reg.task_create("lantern", "Light the lower hall", topic="lantern")
        self.room = self.request(f"/api/cards/{self.card['id']}/chats", "POST", {"cli": "claude"})[1].get("room") \
            if self.writes else f"task-{self.card['id'][:8]}-1"

    def page(self, room=None, cookie=True):
        return self.request(f"/api/taskchat/{room or self.room}", cookie=cookie)

    def raw(self, path, cookie=True):
        headers = {"Cookie": f"{auth.COOKIE}={auth.session_value(self.token)}"} if cookie else {}
        conn = http.client.HTTPConnection("127.0.0.1", self.httpd.server_address[1], timeout=5)
        conn.request("GET", path, headers=headers)
        resp = conn.getresponse()
        body = resp.read()
        conn.close()
        return resp.status, dict(resp.getheaders()), body

    def say(self, who, role, text, cli=""):
        ChatStore.channel(self.dir, self.room).append(Entry(who=who, role=role, text=text, cli=cli or "claude"))


class OffTests(_Page):
    flags = {}

    def test_flag_off_is_dev(self):
        self.assertEqual(self.raw("/chat?room=" + self.room)[0], 404)
        self.assertEqual(self.page()[0], 404)
        status, state = self.request("/api/sessions")
        self.assertEqual((status, state["chat_page"]), (200, False))
        status, body = self.request(f"/api/chat/{self.room}", "POST", {"text": "light it"})
        self.assertEqual(status, 202, body)
        self.wait_reply(self.room)
        stdin = json.loads((self.work / "fake-turns.jsonl").read_text().splitlines()[0])["stdin"]
        self.assertNotIn("TASK digest:", stdin)


class ReadTests(_Page):
    def test_page_and_assets_need_the_pairing(self):
        status, headers, body = self.raw("/chat?room=" + self.room)
        self.assertEqual(status, 200)
        self.assertIn("script-src 'self'", headers["Content-Security-Policy"])
        self.assertIn(b'src="/static/chat.js"', body)
        self.assertNotIn(b"<script>", body)
        for name in ("chat.js", "chat.css"):
            self.assertEqual(self.raw("/static/" + name)[0], 200)
        self.assertEqual(self.raw("/chat?room=" + self.room, cookie=False)[0], 401)
        self.assertEqual(self.page(cookie=False)[0], 401)
        self.assertEqual(self.request(f"/api/taskchat/{self.room}", cookie=False,
                                      headers={"Cookie": f"{auth.COOKIE}=forged"})[0], 401)
        self.assertEqual(self.request("/api/sessions")[1]["chat_page"], True)

    def test_history_as_view_model_events(self):
        self.say("You", "owner", "Is the lower hall lit?")
        self.say("Claude", "cli", "Reading the torch map.", "claude")
        self.say("Claude", "cli", "Two torches are out.", "claude")
        status, body = self.page()
        self.assertEqual(status, 200, body)
        self.assertEqual(body["head"]["title"], "Light the lower hall")
        events = body["events"]
        self.assertEqual([e["type"] for e in events], ["message", "message"])
        self.assertEqual([e["role"] for e in events], ["owner", "cli"])
        self.assertEqual(events[1]["who"], "Claude")
        self.assertEqual(events[1]["color"], "#e07a4a")
        self.assertRegex(events[1]["clock"], r"^\d\d:\d\d$")
        self.assertIn("Two torches are out.", events[1]["parts"][0]["text"])
        self.assertFalse(body["running"])
        self.assertIsNone(body["using"])
        self.assertTrue(body["writes"])
        self.assertEqual(body["csrf"], auth.csrf_value(self.token))

    def test_tail_and_bad_rooms(self):
        for n in range(30):
            self.say("You", "owner", f"note {n}")
            self.say("Claude", "cli", f"ok {n}\n✓", "claude")
        body = self.page()[1]
        self.assertEqual(len(body["events"]), 40)
        self.assertTrue(body["more"])
        self.assertEqual(len(self.request(f"/api/taskchat/{self.room}?tail=5")[1]["events"]), 5)
        self.assertEqual(self.request("/api/taskchat/..%2Fx")[0], 400)
        self.assertEqual(self.request("/api/taskchat/bad%20room")[0], 404)
        self.assertEqual(self.request("/api/taskchat/" + "x" * 90)[0], 404)

    def test_hostile_chat_comes_back_inert(self):
        self.say("You", "owner", HOSTILE)
        self.say("Claude", "cli", HOSTILE, "claude")
        status, body = self.page()
        self.assertEqual(status, 200)
        blob = json.dumps(body)
        self.assertNotIn("/home/keeper", blob)
        self.assertNotIn("sk-ant-api03", blob)
        self.assertIn("@external/", blob)
        self.assertIn("[redacted]", blob)
        self.assertIn("<img src=x onerror=alert(1)><script>alert('pwned')", body["events"][0]["parts"][0]["text"])

    def test_the_page_sets_chat_text_only_as_text(self):
        js = (STATIC / "chat.js").read_text(encoding="utf-8")
        for sink in ("innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval(", "new Function",
                     "setAttribute(\"on", "href ="):
            self.assertNotIn(sink, js)
        self.assertIn("textContent", js)
        html = (STATIC / "chat.html").read_text(encoding="utf-8")
        self.assertNotRegex(html, r"https?://")
        self.assertIsNone(re.search(r"<script>|\son[a-z]+=", html))

    def test_a_change_reaches_the_live_channel(self):
        conn = http.client.HTTPConnection("127.0.0.1", self.httpd.server_address[1], timeout=5)
        conn.request("GET", "/api/events", headers={"Cookie": f"{auth.COOKIE}={auth.session_value(self.token)}"})
        resp = conn.getresponse()
        self.assertEqual(resp.status, 200)
        resp.fp.readline()
        time.sleep(0.2)
        self.say("Claude", "cli", "A torch flickers.", "claude")
        seen, deadline = b"", time.time() + 5
        while b"event: change" not in seen and time.time() < deadline:
            seen += resp.fp.readline()
        conn.close()
        self.assertIn(b"event: change", seen)


class SendTests(_Page):
    def test_send_streams_and_shows_using(self):
        (self.work / "fake-delay.txt").write_text("0.4", encoding="utf-8")
        (self.work / "fake-replies.json").write_text(json.dumps(
            ["Lighting the first torch.\n\nBoth lit.\nTASK digest: lower hall lit, stairs next"]), encoding="utf-8")
        status, body = self.request(f"/api/chat/{self.room}", "POST", {"text": "light the lower hall"})
        self.assertEqual(status, 202, body)
        streaming, deadline = None, time.time() + 10
        while streaming is None and time.time() < deadline:
            got = self.page()[1]
            last = got["events"][-1] if got["events"] else {}
            if got["running"] and last.get("role") == "cli" and last.get("streaming"):
                streaming = got
            time.sleep(0.05)
        self.assertIsNotNone(streaming, "no streaming bubble while the CLI ran")
        self.assertEqual(streaming["events"][-1]["cli"], "claude")
        self.assertIn("task card", streaming["using"]["line"])
        self.assertEqual(streaming["using"]["type"], "using_changed")
        self.wait_done(self.room)
        done = self.page()[1]
        self.assertFalse(done["running"])
        self.assertFalse(done["events"][-1]["streaming"])
        self.assertIn("Both lit.", json.dumps(done["events"][-1]))
        items = done["using"]["items"]
        self.assertTrue(items and all(not i["source"].startswith(("/", "\\")) and ":\\" not in i["source"]
                                      for i in items))
        stdin = json.loads((self.work / "fake-turns.jsonl").read_text().splitlines()[0])["stdin"]
        self.assertIn("TASK digest:", stdin)
        self.assertIn("Light the lower hall", stdin)
        self.assertTrue(stdin.endswith("light the lower hall"))
        self.request(f"/api/chat/{self.room}", "POST", {"text": "and the stairs?"})
        self.wait_reply(self.room, 2)
        self.wait_done(self.room)
        self.assertIn("lower hall lit", json.dumps(self.page()[1]["using"]))

    def test_guards_on_send(self):
        path = f"/api/chat/{self.room}"
        self.assertEqual(self.request(path, "POST", {"text": "hi"}, csrf=False)[0], 403)
        self.assertEqual(self.request(path, "POST", {"text": "hi"}, cookie=False)[0], 401)
        self.assertEqual(self.request(path, "POST", b"x" * (server.MAX_BODY + 1))[0], 413)
        self.assertFalse((self.work / "fake-turns.jsonl").exists())


class WritesOffTests(_Page):
    writes = False

    def test_read_works_send_refused(self):
        self.say("You", "owner", "Is the hall lit?")
        status, body = self.page()
        self.assertEqual(status, 200)
        self.assertFalse(body["writes"])
        self.assertNotIn("csrf", body)
        self.assertEqual(len(body["events"]), 1)
        self.assertEqual(self.request(f"/api/chat/{self.room}", "POST", {"text": "light it"})[0], 405)
        self.assertFalse((self.work / "fake-turns.jsonl").exists())
