"""CHAT-ATTACH.4: attachments copy into the room's resources/, get indexed at once and ride the next send; @ lists
the room's relative paths; the Windows drop's message handling. No Tk.

Made-up rooms only (a lighthouse project). The Tk side (Attach, the card, the room files panel, the @ list) runs in
``_chat_attach_probe.py``, out of process. The ctypes drop is driven by a fake API here; it was not run on Windows.
"""

import os
import subprocess  # noqa: TID251  # runs the Tk probe out of process
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from chat_context import attach, mentions  # noqa: E402
from chat_context import index as ix  # noqa: E402
from chat_context.retriever import ContextRetriever, Task  # noqa: E402
from chat_context.store import Entry  # noqa: E402
from chat_context.view_model import ChatViewModel  # noqa: E402
from cli_avatars.app import win_drop  # noqa: E402

TOKEN = "ghp_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8"


def _write(path: Path, data) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(data, bytes):
        path.write_bytes(data)
    else:
        path.write_text(data, encoding="utf-8")
    return path


def _symlink(target: Path, link: Path) -> bool:
    try:
        os.symlink(target, link)
        return True
    except (OSError, NotImplementedError):
        return False


class Base(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp = Path(self._tmp.name)
        self.project = self.tmp / "faro"
        self.room = self.project / "tasks" / "encender-faro"
        _write(self.room / "TASK.md", "# Encender el faro\n\nCambiar la mecha antes de la tormenta.\n")
        _write(self.room / "chat.md", "# encender-faro\n\n")
        _write(self.room / "tools.md", "# Tools\n")
        (self.room / "resources").mkdir()
        self.outside = self.tmp / "escritorio"
        self.outside.mkdir()

    def tearDown(self):
        self._tmp.cleanup()

    def rejected(self, reason, *args, **kw):
        with self.assertRaises(attach.Rejected) as caught:
            attach.attach(*args, **kw)
        self.assertEqual(caught.exception.reason, reason, caught.exception)
        return caught.exception


class AttachTests(Base):
    def test_copies_into_resources(self):
        src = _write(self.outside / "mecha.md", "Mecha de algodón trenzado, 2 metros.\n")
        got = attach.attach(src, self.room)
        self.assertEqual(got.name, "mecha.md")
        self.assertEqual(got.rel, "resources/mecha.md")
        self.assertTrue(got.new)
        self.assertEqual(got.size, src.stat().st_size)
        self.assertEqual((self.room / "resources" / "mecha.md").read_bytes(), src.read_bytes())
        self.assertTrue(src.exists())
        self.assertEqual([p.name for p in (self.room / "resources").iterdir()], ["mecha.md"])

    def test_reject_type(self):
        for name in ("faro.exe", "arranque.bat", "script.ps1", "lanzar.sh", "macro.docm", "sin-extension", "x.lnk"):
            src = _write(self.outside / name, b"MZ\x90\x00")
            self.rejected("type", src, self.room)
        self.assertEqual(list((self.room / "resources").iterdir()), [])

    def test_allowed_types(self):
        for name in ("plano.png", "foto.JPG", "notas.txt", "datos.csv", "lista.json", "manual.pdf", "faro.py"):
            src = _write(self.outside / name, f"contenido {name}".encode())
            self.assertEqual(attach.attach(src, self.room).name, name)

    def test_reject_size(self):
        src = _write(self.outside / "grande.txt", b"x" * 2048)
        self.rejected("size", src, self.room, limit=1024)
        self.assertEqual(list((self.room / "resources").iterdir()), [], "nothing half-copied")
        self.assertEqual(attach.attach(src, self.room, limit=4096).size, 2048)

    def test_size_limit_from_config(self):
        self.assertEqual(attach.limit({}), attach.DEFAULT_MB * 1024 * 1024)
        self.assertEqual(attach.limit({"chat": {"attach_max_mb": 3}}), 3 * 1024 * 1024)
        for bad in (0, -1, 10_000, "5", True, 2.5):
            self.assertEqual(attach.limit({"chat": {"attach_max_mb": bad}}), attach.DEFAULT_MB * 1024 * 1024, bad)

    def test_reject_dotdot_names(self):
        src = _write(self.outside / "mecha.md", "mecha")
        for name in ("..", "../mecha.md", "..\\mecha.md", "resources/../../x.md", "a/../b.md"):
            self.rejected("name", src, self.room, name=name)
        self.assertFalse((self.room / "mecha.md").exists())
        self.assertFalse((self.project / "tasks" / "mecha.md").exists())

    def test_reject_absolute_names(self):
        src = _write(self.outside / "mecha.md", "mecha")
        for name in ("/etc/mecha.md", "C:\\Users\\x\\mecha.md", "C:mecha.md", "\\\\server\\share\\m.md",
                     "\\mecha.md", "sub/mecha.md"):
            self.rejected("name", src, self.room, name=name)

    def test_reject_bad_names(self):
        src = _write(self.outside / "mecha.md", "mecha")
        for name in ("", ".oculto.md", "CON.txt", "nul.md", "mecha.md.", "mecha.md ", "a\x00b.md", "a\nb.md",
                     "x" * 200 + ".md", "a:b.md", "a*b.md"):
            self.rejected("name", src, self.room, name=name)

    def test_reject_symlink_source(self):
        real = _write(self.outside / "real.md", "secreto")
        link = self.outside / "enlace.md"
        if not _symlink(real, link):
            self.skipTest("no symlinks here")
        self.rejected("symlink", link, self.room)

    def test_reject_symlink_resources(self):
        src = _write(self.outside / "mecha.md", "mecha")
        (self.room / "resources").rmdir()
        elsewhere = self.tmp / "otro"
        elsewhere.mkdir()
        if not _symlink(elsewhere, self.room / "resources"):
            self.skipTest("no symlinks here")
        self.rejected("symlink", src, self.room)
        self.assertEqual(list(elsewhere.iterdir()), [])

    def test_reject_symlink_target(self):
        src = _write(self.outside / "mecha.md", "mecha nueva")
        victim = _write(self.outside / "victima.md", "no tocar")
        if not _symlink(victim, self.room / "resources" / "mecha.md"):
            self.skipTest("no symlinks here")
        got = attach.attach(src, self.room)
        self.assertNotEqual(got.name, "mecha.md")
        self.assertEqual(victim.read_text(encoding="utf-8"), "no tocar")

    def test_reject_not_a_file(self):
        self.rejected("missing", self.outside / "no-existe.md", self.room)
        folder = self.outside / "carpeta.md"
        folder.mkdir()
        self.rejected("missing", folder, self.room)

    def test_dedupe_by_hash(self):
        a = _write(self.outside / "mecha.md", "Mecha de algodón.\n")
        b = _write(self.outside / "copia-de-mecha.md", "Mecha de algodón.\n")
        first = attach.attach(a, self.room)
        second = attach.attach(b, self.room)
        self.assertTrue(first.new)
        self.assertFalse(second.new)
        self.assertEqual(second.name, "mecha.md")
        self.assertEqual(sorted(p.name for p in (self.room / "resources").iterdir()), ["mecha.md"])

    def test_same_name_other_content_gets_a_new_name(self):
        attach.attach(_write(self.outside / "mecha.md", "uno"), self.room)
        other = self.tmp / "otra"
        got = attach.attach(_write(other / "mecha.md", "dos"), self.room)
        self.assertEqual(got.name, "mecha-2.md")
        self.assertTrue(got.new)
        self.assertEqual((self.room / "resources" / "mecha.md").read_text(encoding="utf-8"), "uno")

    def test_note_round_trip(self):
        got = attach.attach(_write(self.outside / "plano.png", b"\x89PNG" + b"\0" * 2100), self.room)
        text = attach.note(got)
        self.assertNotIn(str(self.tmp), text)
        self.assertEqual(attach.parse_note(text), ("plano.png", got.size))
        self.assertIsNone(attach.parse_note("adjunto: ../../x"))
        self.assertIsNone(attach.parse_note("Hola, revisa resources/plano.png"))

    def test_enabled_follows_the_redesign_flags(self):
        self.assertFalse(attach.enabled({}))
        self.assertFalse(attach.enabled({"chat": {"bubbles": "yes"}}))
        self.assertTrue(attach.enabled({"chat": {"bubbles": True}}))
        self.assertTrue(attach.enabled({"chat": {"index": True}}))


class IndexTests(Base):
    def test_new_file_indexed_alone(self):
        index = ix.Index(self.tmp / "cache.sqlite3", self.project)
        index.sync()
        before = index.stats()
        got = attach.attach(_write(self.outside / "mecha.md", f"Mecha de algodón trenzado {TOKEN}.\n"), self.room)
        rel = "tasks/encender-faro/" + got.rel
        self.assertEqual(index.add(rel), 1)
        self.assertEqual(index.stats()["docs"], before["docs"] + 1)
        hits = index.search(["trenzado"])
        self.assertEqual([h["path"] for h in hits], [rel])
        self.assertNotIn(TOKEN, hits[0]["text"])
        self.assertEqual(index.sync(), [], "the next sync finds nothing left to do")
        index.close()

    def test_add_refuses_outside_and_symlinks(self):
        index = ix.Index(self.tmp / "cache.sqlite3", self.project)
        _write(self.tmp / "fuera.md", "fuera")
        for rel in ("../fuera.md", "/etc/passwd", "tasks/encender-faro/resources/../../../../fuera.md",
                    "tasks/encender-faro/resources/no-existe.md"):
            self.assertEqual(index.add(rel), 0, rel)
        real = _write(self.outside / "real.md", "secreto")
        if _symlink(real, self.room / "resources" / "enlace.md"):
            self.assertEqual(index.add("tasks/encender-faro/resources/enlace.md"), 0)
        self.assertEqual(index.stats()["docs"], 0)
        index.close()

    def test_binary_kept_as_name_only(self):
        index = ix.Index(self.tmp / "cache.sqlite3", self.project)
        got = attach.attach(_write(self.outside / "plano.png", b"\x89PNG\0\0secret"), self.room)
        index.add("tasks/encender-faro/" + got.rel)
        hits = index.search(["plano"])
        self.assertEqual(hits[0]["kind"], "file")
        self.assertNotIn("secret", hits[0]["text"])
        index.close()

    def test_pinned_file_rides_the_next_send(self):
        index = ix.Index(self.tmp / "cache.sqlite3", self.project)
        got = attach.attach(_write(self.outside / "inventario.md", "Tres latas de aceite de ballena.\n"), self.room)
        rel = "tasks/encender-faro/" + got.rel
        index.add(rel)
        task = Task(room="encender-faro", title="Encender el faro", header="# Encender el faro")
        plain = ContextRetriever(index).build(task, "mira esto")
        self.assertNotIn(rel, [i["path"] for i in plain["items"]])
        pinned = ContextRetriever(index).build(task, "mira esto", pinned=[rel])
        self.assertIn(rel, [i["path"] for i in pinned["items"]])
        self.assertIn("aceite de ballena", pinned["text"])
        outside = ContextRetriever(index).build(task, "x", pinned=["../../fuera.md"])
        self.assertFalse([i for i in outside["items"] if "fuera" in i["path"] or i["terms"] == ["attached / @"]])
        index.close()


class MentionTests(Base):
    def setUp(self):
        super().setUp()
        _write(self.room / "resources" / "mecha.md", "mecha")
        _write(self.room / "resources" / "planos" / "torre.png", b"\x89PNG")
        _write(self.tmp / "secreto.md", "no")

    def test_room_paths_are_relative(self):
        paths = mentions.room_paths(self.room)
        self.assertEqual(paths[:3], ["TASK.md", "chat.md", "tools.md"])
        self.assertIn("resources/mecha.md", paths)
        self.assertIn("resources/planos/torre.png", paths)
        for path in paths:
            self.assertFalse(path.startswith(("/", "\\")) or ":" in path or ".." in path.split("/"), path)

    def test_symlinks_left_out(self):
        if not _symlink(self.tmp / "secreto.md", self.room / "resources" / "enlace.md"):
            self.skipTest("no symlinks here")
        _symlink(self.tmp, self.room / "resources" / "arriba")
        paths = mentions.room_paths(self.room)
        self.assertNotIn("resources/enlace.md", paths)
        self.assertFalse(any(p.startswith("resources/arriba") for p in paths), paths)

    def test_complete_after_at(self):
        text = "revisa @mec"
        got = mentions.complete(text, len(text), mentions.room_paths(self.room))
        self.assertEqual(got, (7, ["resources/mecha.md"]))
        got = mentions.complete("@", 1, mentions.room_paths(self.room))
        self.assertEqual(got[0], 0)
        self.assertIn("TASK.md", got[1])
        self.assertIsNone(mentions.complete("correo@mec", 10, mentions.room_paths(self.room)))
        self.assertIsNone(mentions.complete("sin arroba", 10, mentions.room_paths(self.room)))

    def test_complete_never_lists_outside(self):
        paths = mentions.room_paths(self.room)
        for typed in ("@../", "@/", "@/etc", "@C:", "@..", "@\\"):
            got = mentions.complete(typed, len(typed), paths)
            self.assertTrue(got is None or got[1] == [], (typed, got))

    def test_pick_replaces_the_token(self):
        text = "revisa @mec y dime"
        self.assertEqual(mentions.pick(text, 11, 7, "resources/mecha.md"),
                         ("revisa @resources/mecha.md y dime", 26))
        self.assertEqual(mentions.pick("@ta", 3, 0, "TASK.md"), ("@TASK.md ", 9))

    def test_mentioned(self):
        paths = mentions.room_paths(self.room)
        self.assertEqual(mentions.mentioned("mira @resources/mecha.md y @../secreto.md y @TASK.md", paths),
                         ["resources/mecha.md", "TASK.md"])


class ViewModelTests(unittest.TestCase):
    def test_stored_note_becomes_an_attached_card(self):
        vm = ChatViewModel({}, {})
        text = attach.note(attach.Attached(name="plano.png", rel="resources/plano.png", size=2150, sha256="0", new=True))
        chunks = vm.history([Entry(who="You", role="owner", text=text, clock="17:42"),
                             Entry(who="You", role="owner", text="mira el plano", clock="17:43")])
        events = [e for chunk in chunks for e in chunk]
        self.assertEqual(events[0]["type"], "attached")
        self.assertEqual((events[0]["name"], events[0]["size"], events[0]["where"]), ("plano.png", 2150, "resources/"))
        self.assertEqual(events[1]["type"], "message")

    def test_attached_event_is_json(self):
        import json

        event = ChatViewModel({}, {}).attached(f"{TOKEN}.md", 10, clock="09:00")
        self.assertNotIn(TOKEN, json.dumps(event))
        self.assertEqual(event["clock"], "09:00")


class FakeApi:
    """The Win32 calls ``win_drop`` makes, recorded; files come from ``files``."""

    def __init__(self, files, point=(30, 40)):
        self.files, self.point, self.calls = files, point, []

    def DragQueryFileW(self, hdrop, index, buf, size):  # noqa: N802
        self.calls.append(("query", hdrop, index))
        if index == 0xFFFFFFFF:
            return len(self.files)
        name = self.files[index]
        if buf is None:
            return len(name)
        buf.value = name
        return len(name)

    def DragQueryPoint(self, hdrop, point):  # noqa: N802
        point.x, point.y = self.point
        return 1

    def ClientToScreen(self, hwnd, point):  # noqa: N802
        point.x += 100
        point.y += 200
        return 1

    def DragFinish(self, hdrop):  # noqa: N802
        self.calls.append(("finish", hdrop))

    def CallWindowProcW(self, old, hwnd, msg, wparam, lparam):  # noqa: N802
        self.calls.append(("old", msg))
        return 7


class WinDropTests(unittest.TestCase):
    def test_drop_message_gives_paths_and_point(self):
        api = FakeApi(["C:\\Users\\guarda\\mecha.md", "C:\\Users\\guarda\\plano.png"])
        got = []
        target = win_drop.Target(api, hwnd=5, old=99)
        target.handlers.append(lambda paths, x, y: got.append((paths, x, y)) or True)
        self.assertEqual(target.proc(5, win_drop.WM_DROPFILES, 1234, 0), 0)
        self.assertEqual(got, [(["C:\\Users\\guarda\\mecha.md", "C:\\Users\\guarda\\plano.png"], 130, 240)])
        self.assertIn(("finish", 1234), api.calls)
        self.assertNotIn(("old", win_drop.WM_DROPFILES), api.calls)

    def test_other_messages_go_to_the_old_proc(self):
        api = FakeApi([])
        target = win_drop.Target(api, hwnd=5, old=99)
        self.assertEqual(target.proc(5, 0x0200, 0, 0), 7)
        self.assertEqual(api.calls, [("old", 0x0200)])

    def test_handler_error_still_finishes(self):
        api = FakeApi(["C:\\x.md"])
        target = win_drop.Target(api, hwnd=5, old=99)

        def boom(_paths, _x, _y):
            raise ValueError("boom")

        target.handlers.append(boom)
        target.proc(5, win_drop.WM_DROPFILES, 77, 0)
        self.assertIn(("finish", 77), api.calls)

    def test_first_handler_that_takes_it_wins(self):
        api = FakeApi(["C:\\x.md"])
        target = win_drop.Target(api, hwnd=5, old=99)
        seen = []
        target.handlers += [lambda *_a: seen.append("dock") or False, lambda *_a: seen.append("window") or True,
                            lambda *_a: seen.append("never") or True]
        target.proc(5, win_drop.WM_DROPFILES, 1, 0)
        self.assertEqual(seen, ["dock", "window"])

    def test_off_windows_install_is_a_no_op(self):
        if sys.platform == "win32":
            self.skipTest("Windows")
        self.assertIsNone(win_drop.install(object(), lambda *_a: True))
        self.assertFalse(win_drop.available())


class ProbeTests(unittest.TestCase):
    def test_tk_probe(self):
        with tempfile.TemporaryDirectory() as tmp:
            run = subprocess.run([sys.executable, str(ROOT / "tests" / "_chat_attach_probe.py"), str(ROOT), tmp],
                                 capture_output=True, text=True, timeout=180)
        if run.returncode == 77:
            self.skipTest("no Tk display")
        self.assertEqual(run.returncode, 0, run.stdout[-3000:] + run.stderr[-3000:])
        self.assertIn("done", run.stdout)


if __name__ == "__main__":
    unittest.main()
