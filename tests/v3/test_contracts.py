"""Contract schemas: shipped examples validate, invalid data is rejected."""

import copy
import json
import unittest
from pathlib import Path

from v3.core import models

EXAMPLES = Path(__file__).resolve().parent / "examples"


def ex(name):
    """A fresh deep copy of a shipped example, safe to mutate."""
    return copy.deepcopy(json.loads((EXAMPLES / f"{name}.json").read_text(encoding="utf-8")))


class SchemasAndExamples(unittest.TestCase):
    def test_all_schemas_present(self):
        self.assertEqual(
            models.schema_names(),
            ["bot-session", "kit", "skin", "snapshot", "task", "task-binding", "wip-summary"],
        )

    def test_schemas_are_valid_2020_12(self):
        for name in models.schema_names():
            with self.subTest(name):
                models.check_schema(name)

    def test_every_example_validates(self):
        files = sorted(EXAMPLES.glob("*.json"))
        self.assertGreaterEqual(len(files), 10)
        for path in files:
            name = path.name.split(".")[0]
            with self.subTest(path.name):
                models.assert_valid(name, json.loads(path.read_text(encoding="utf-8")))

    def test_every_schema_has_an_example(self):
        have = {p.name.split(".")[0] for p in EXAMPLES.glob("*.json")}
        self.assertEqual(have, set(models.schema_names()))

    def test_load_and_validate_file(self):
        data = models.load_and_validate("skin", EXAMPLES / "skin.json")
        self.assertEqual(data["id"], "little_grok")

    def test_unknown_schema(self):
        with self.assertRaises(models.ContractError):
            models.load_schema("nope")


class TaskContract(unittest.TestCase):
    def test_local_and_notion_valid(self):
        self.assertTrue(models.is_valid("task", ex("task.local")))
        self.assertTrue(models.is_valid("task", ex("task.notion")))

    def test_local_task_must_not_carry_external_id(self):
        t = ex("task.local")
        t["externalId"] = "abc"
        self.assertFalse(models.is_valid("task", t))

    def test_notion_task_requires_external_id(self):
        t = ex("task.notion")
        del t["externalId"]
        self.assertFalse(models.is_valid("task", t))

    def test_unknown_source_rejected(self):
        t = ex("task.local")
        t["source"] = "jira"
        self.assertFalse(models.is_valid("task", t))

    def test_unknown_field_rejected(self):
        t = ex("task.local")
        t["extra"] = 1
        self.assertFalse(models.is_valid("task", t))

    def test_bad_values_rejected(self):
        cases = {
            "id not uuid": ("id", "1234"),
            "empty title": ("title", ""),
            "title too long": ("title", "x" * 501),
            "bad status": ("status", "doing"),
            "ai_board false": ("ai_board", False),
            "bad engine": ("engine", "Claude Code"),
            "http url": ("url", "http://example.com/x"),
            "naive date": ("last_edited_at", "2026-01-15T10:02:00"),
            "offset date": ("last_edited_at", "2026-01-15T10:02:00+01:00"),
            "garbage date": ("last_edited_at", "yesterday"),
        }
        for label, (key, value) in cases.items():
            with self.subTest(label):
                t = ex("task.local")
                t[key] = value
                self.assertFalse(models.is_valid("task", t))

    def test_null_engine_and_duplicate_tags(self):
        t = ex("task.local")
        t["engine"] = None
        self.assertTrue(models.is_valid("task", t))
        t["tags"] = ["a", "a"]
        self.assertFalse(models.is_valid("task", t))

    def test_validation_errors_are_listed(self):
        t = ex("task.local")
        t["status"] = "nope"
        self.assertTrue(models.validation_errors("task", t))
        with self.assertRaises(models.ContractError):
            models.assert_valid("task", t)


class TaskOptionalFields(unittest.TestCase):
    """next_action, notes and checklist are optional and backwards compatible."""

    def _task(self, **extra):
        t = ex("task.local")
        t.update(extra)
        return t

    def test_existing_tasks_unchanged(self):
        for name in ("task.local", "task.notion"):
            t = ex(name)
            for key in ("next_action", "notes", "checklist"):
                self.assertNotIn(key, t)
            self.assertTrue(models.is_valid("task", t))
            task = models.Task.from_dict(t)
            self.assertIsNone(task.next_action)
            self.assertIsNone(task.notes)
            self.assertEqual(task.checklist, ())
            self.assertEqual(task.to_dict(), t)

    def test_snapshot_with_and_without_new_fields(self):
        s = ex("snapshot.populated")
        self.assertTrue(models.is_valid("snapshot", s))
        s["tasks"][0].update(
            next_action={"kind": "reply", "summary": "Answer the bot"},
            notes="# Notes\n- item",
            checklist=[{"id": "c1", "text": "Step", "done": False}],
        )
        self.assertTrue(models.is_valid("snapshot", s))
        self.assertEqual(models.Snapshot.from_dict(s).to_dict(), s)
        s["tasks"][0]["next_action"]["kind"] = "nope"
        self.assertFalse(models.is_valid("snapshot", s))

    def test_valid_next_actions(self):
        cases = {
            "decide": {
                "kind": "decide", "summary": "Pick one", "prompt": "Which path?",
                "options": [{"id": "a", "label": "Path A"}, {"id": "b", "label": "Path B"}],
            },
            "approve": {"kind": "approve", "summary": "Review PR", "link": "https://example.com/pr/1"},
            "reply": {"kind": "reply", "summary": "Answer the bot", "prompt": "It asked X"},
            "manual": {"kind": "manual", "summary": "Do it by hand"},
        }
        for label, na in cases.items():
            with self.subTest(label):
                t = self._task(next_action=na, notes="# Hi", checklist=[{"id": "1", "text": "a", "done": True}])
                models.assert_valid("task", t)
                self.assertEqual(models.Task.from_dict(t).to_dict(), t)

    def test_null_next_action_and_notes(self):
        t = self._task(next_action=None, notes=None, checklist=[])
        models.assert_valid("task", t)
        task = models.Task.from_dict(t)
        self.assertIsNone(task.next_action)
        models.assert_valid("task", task.to_dict())

    def test_empty_notes_and_options_roundtrip(self):
        t = self._task(notes="", next_action={"kind": "decide", "summary": "x", "options": []})
        models.assert_valid("task", t)
        self.assertEqual(models.Task.from_dict(t).to_dict(), t)

    def test_invalid_next_action_rejected(self):
        bad = {
            "unknown kind": {"kind": "ask", "summary": "x"},
            "missing summary": {"kind": "manual"},
            "missing kind": {"summary": "x"},
            "empty summary": {"kind": "manual", "summary": ""},
            "multiline summary": {"kind": "manual", "summary": "a\nb"},
            "extra field": {"kind": "manual", "summary": "x", "other": 1},
            "option missing label": {"kind": "decide", "summary": "x", "options": [{"id": "a"}]},
            "option not object": {"kind": "decide", "summary": "x", "options": ["a"]},
            "options not array": {"kind": "decide", "summary": "x", "options": {"id": "a", "label": "A"}},
            "option extra field": {"kind": "decide", "summary": "x", "options": [{"id": "a", "label": "A", "z": 1}]},
            "prompt not string": {"kind": "reply", "summary": "x", "prompt": 3},
            "link not string": {"kind": "approve", "summary": "x", "link": 3},
        }
        for label, na in bad.items():
            with self.subTest(label):
                self.assertFalse(models.is_valid("task", self._task(next_action=na)))

    def test_invalid_checklist_and_notes_rejected(self):
        bad = {
            "missing done": [{"id": "1", "text": "a"}],
            "done not bool": [{"id": "1", "text": "a", "done": "yes"}],
            "done int": [{"id": "1", "text": "a", "done": 1}],
            "missing text": [{"id": "1", "done": True}],
            "missing id": [{"text": "a", "done": True}],
            "extra field": [{"id": "1", "text": "a", "done": True, "x": 1}],
            "not array": {"id": "1", "text": "a", "done": True},
            "item not object": ["a"],
        }
        for label, cl in bad.items():
            with self.subTest(label):
                self.assertFalse(models.is_valid("task", self._task(checklist=cl)))
        self.assertFalse(models.is_valid("task", self._task(notes=5)))


class SessionIds(unittest.TestCase):
    def test_short_id_rejected(self):
        for value in ("0f8b6c1e", "abc", "", "12345678", "-0f8b6c1e-3d2a"):
            with self.subTest(value):
                self.assertFalse(models.valid_session_id(value))

    def test_full_ids_accepted(self):
        self.assertTrue(models.valid_session_id("0f8b6c1e-3d2a-4b5c-9e7f-1a2b3c4d5e6f"))
        self.assertTrue(models.valid_session_id("123456789"))  # boundary: 9 chars

    def test_non_string_rejected(self):
        for value in (None, 12345678901, b"0f8b6c1e-3d2a", ["x"]):
            self.assertFalse(models.valid_session_id(value))

    def test_bad_characters_and_overlong_rejected(self):
        self.assertFalse(models.valid_session_id("0f8b6c1e 3d2a-4b5c"))
        self.assertFalse(models.valid_session_id("0f8b6c1e:3d2a-4b5c"))
        self.assertFalse(models.valid_session_id("a" * 129))

    def test_short_id_rejected_in_bot_session(self):
        b = ex("bot-session")
        b["session_id"] = "0f8b6c1e"
        b["bot_key"] = "claude:0f8b6c1e"
        self.assertFalse(models.is_valid("bot-session", b))

    def test_short_id_rejected_in_binding(self):
        b = ex("task-binding")
        b["session_id"] = "0f8b6c1e"
        self.assertFalse(models.is_valid("task-binding", b))

    def test_same_prefix_two_bots(self):
        a = models.make_bot_key("claude", "0f8b6c1e-aaaa-4b5c-9e7f-1a2b3c4d5e6f")
        b = models.make_bot_key("claude", "0f8b6c1e-bbbb-4b5c-9e7f-1a2b3c4d5e6f")
        self.assertNotEqual(a, b)

    def test_make_bot_key_never_completes_ids(self):
        with self.assertRaises(ValueError):
            models.make_bot_key("claude", "0f8b6c1e")
        with self.assertRaises(ValueError):
            models.make_bot_key("Bad Engine", "0f8b6c1e-3d2a-4b5c-9e7f-1a2b3c4d5e6f")

    def test_split_bot_key(self):
        key = "claude:0f8b6c1e-3d2a-4b5c-9e7f-1a2b3c4d5e6f"
        self.assertEqual(models.split_bot_key(key), ("claude", key.split(":", 1)[1]))
        with self.assertRaises(ValueError):
            models.split_bot_key("claude:0f8b6c1e")

    def test_observation_rejects_short_id(self):
        with self.assertRaises(ValueError):
            models.SessionObservation(engine="claude", session_id="0f8b6c1e", observed_at=0.0)

    def test_binding_key(self):
        task = "11111111-2222-4333-8444-555555555555"
        sid = "0f8b6c1e-3d2a-4b5c-9e7f-1a2b3c4d5e6f"
        self.assertEqual(models.binding_key(task, "claude", sid), f"{task}|claude:{sid}")
        self.assertEqual(models.binding_key(task, "grok", None), f"{task}|grok:-")
        with self.assertRaises(ValueError):
            models.binding_key(task, "claude", "0f8b6c1e")


class BotSessionContract(unittest.TestCase):
    def test_valid(self):
        self.assertTrue(models.is_valid("bot-session", ex("bot-session")))

    def test_presence_and_status_are_separate_enums(self):
        b = ex("bot-session")
        b["status"] = "live"  # presence value in the status field
        self.assertFalse(models.is_valid("bot-session", b))
        b = ex("bot-session")
        b["presence"] = "busy"
        self.assertFalse(models.is_valid("bot-session", b))

    def test_private_fields_cannot_leak(self):
        for field in ("pid", "cwd", "prompt", "command"):
            with self.subTest(field):
                b = ex("bot-session")
                b[field] = "x"
                self.assertFalse(models.is_valid("bot-session", b))


class BindingContract(unittest.TestCase):
    def test_explicit_and_engine_level_valid(self):
        self.assertTrue(models.is_valid("task-binding", ex("task-binding")))
        self.assertTrue(models.is_valid("task-binding", ex("task-binding.engine-level")))

    def test_engine_level_requires_null_session(self):
        b = ex("task-binding.engine-level")
        b["session_id"] = "0f8b6c1e-3d2a-4b5c-9e7f-1a2b3c4d5e6f"
        self.assertFalse(models.is_valid("task-binding", b))

    def test_explicit_requires_session(self):
        b = ex("task-binding")
        b["session_id"] = None
        self.assertFalse(models.is_valid("task-binding", b))

    def test_bad_level_and_source(self):
        b = ex("task-binding")
        b["level"] = "guess"
        self.assertFalse(models.is_valid("task-binding", b))
        b = ex("task-binding")
        b["source"] = "magic"
        self.assertFalse(models.is_valid("task-binding", b))


class WipContract(unittest.TestCase):
    def test_valid(self):
        self.assertTrue(models.is_valid("wip-summary", ex("wip-summary")))

    def test_negative_count_rejected(self):
        w = ex("wip-summary")
        w["bots_live"] = -1
        self.assertFalse(models.is_valid("wip-summary", w))

    def test_bad_mismatch_kind_rejected(self):
        w = ex("wip-summary")
        w["mismatches"] = [{"kind": "other", "task_id": "x", "bot_key": None}]
        self.assertFalse(models.is_valid("wip-summary", w))

    def test_valid_mismatch_and_nested_count_rule(self):
        w = ex("wip-summary")
        w["mismatches"] = [{"kind": "in_progress_without_bot", "task_id": "x", "bot_key": None}]
        self.assertTrue(models.is_valid("wip-summary", w))
        w["by_engine"]["claude"]["bots_live"] = -2
        self.assertFalse(models.is_valid("wip-summary", w))


class SnapshotContract(unittest.TestCase):
    def test_first_boot_and_populated_valid(self):
        self.assertTrue(models.is_valid("snapshot", ex("snapshot.first-boot")))
        self.assertTrue(models.is_valid("snapshot", ex("snapshot.populated")))

    def test_refs_are_enforced(self):
        s = ex("snapshot.populated")
        s["tasks"][0]["source"] = "jira"
        self.assertFalse(models.is_valid("snapshot", s))
        s = ex("snapshot.populated")
        s["bots"][0]["session_id"] = "0f8b6c1e"
        self.assertFalse(models.is_valid("snapshot", s))
        s = ex("snapshot.populated")
        s["wip"]["bots_live"] = -1
        self.assertFalse(models.is_valid("snapshot", s))

    def test_local_mode_sync_shape(self):
        s = ex("snapshot.first-boot")
        self.assertIsNone(s["sync"]["source"])
        s["sync"]["source"] = "jira"
        self.assertFalse(models.is_valid("snapshot", s))
        s = ex("snapshot.first-boot")
        s["sync"]["error"] = "boom"
        self.assertFalse(models.is_valid("snapshot", s))

    def test_version_and_unknown_fields(self):
        s = ex("snapshot.first-boot")
        s["v"] = 2
        self.assertFalse(models.is_valid("snapshot", s))
        s = ex("snapshot.first-boot")
        s["extra"] = 1
        self.assertFalse(models.is_valid("snapshot", s))


class SkinContract(unittest.TestCase):
    def test_valid_v1(self):
        self.assertTrue(models.is_valid("skin", ex("skin")))

    def test_idle_is_required(self):
        s = ex("skin")
        del s["states"]["idle"]
        self.assertFalse(models.is_valid("skin", s))

    def test_only_png_sheets_and_no_path_traversal(self):
        for bad in ("sheet.js", "../sheet.png", "dir/sheet.png", "sheet.png.js"):
            with self.subTest(bad):
                s = ex("skin")
                s["sheet"]["file"] = bad
                self.assertFalse(models.is_valid("skin", s))

    def test_bad_id_version_contract(self):
        for key, value in (("id", "Little Grok"), ("version", "1.0"), ("contract", 2), ("kind", "script")):
            with self.subTest(key):
                s = ex("skin")
                s[key] = value
                self.assertFalse(models.is_valid("skin", s))

    def test_param_types(self):
        s = ex("skin")
        s["params"]["mode"] = {
            "type": "select", "label": "Modo", "target": "mode",
            "options": ["ground", "fly"], "default": "fly",
        }
        s["params"]["scale"] = {
            "type": "range", "label": "Escala", "target": "scale",
            "min": 0.5, "max": 2, "step": 0.1, "default": 1,
        }
        self.assertTrue(models.is_valid("skin", s))

    def test_param_rejections(self):
        s = ex("skin")
        s["params"]["glow"]["default"] = "red"
        self.assertFalse(models.is_valid("skin", s))
        s = ex("skin")
        s["params"]["hue"]["target"] = "code"
        self.assertFalse(models.is_valid("skin", s))
        s = ex("skin")
        s["params"]["Bad-Name"] = s["params"]["shadow"]
        self.assertFalse(models.is_valid("skin", s))
        s = ex("skin")
        s["params"]["x"] = {"type": "script", "label": "x", "target": "hue", "default": 1}
        self.assertFalse(models.is_valid("skin", s))

    def test_too_many_params(self):
        s = ex("skin")
        for i in range(17):
            s["params"][f"p{i}"] = s["params"]["shadow"]
        self.assertFalse(models.is_valid("skin", s))

    def test_animation_bounds(self):
        s = ex("skin")
        s["states"]["idle"]["fps"] = 0
        self.assertFalse(models.is_valid("skin", s))
        s = ex("skin")
        s["states"]["idle"]["frames"] = 65
        self.assertFalse(models.is_valid("skin", s))
        s = ex("skin")
        s["states"]["dancing"] = s["states"]["idle"]
        self.assertFalse(models.is_valid("skin", s))


class KitContract(unittest.TestCase):
    def test_skins_modeler_valid(self):
        self.assertTrue(models.is_valid("kit", ex("kit")))

    def test_null_server_allowed(self):
        k = ex("kit")
        k["server"] = None
        self.assertTrue(models.is_valid("kit", k))

    def test_rejections(self):
        cases = (
            ("permissions", ["root:all"]),
            ("permissions", ["skins:read", "skins:read"]),
            ("id", "Skins Modeler"),
            ("version", "latest"),
            ("server", "../evil:Kit"),
        )
        for key, value in cases:
            with self.subTest(key=key, value=value):
                k = ex("kit")
                k[key] = value
                self.assertFalse(models.is_valid("kit", k))

    def test_ui_must_be_local_js_and_known_mount(self):
        k = ex("kit")
        k["ui"]["module"] = "https_cdn.example.js/x.js"
        self.assertFalse(models.is_valid("kit", k))
        k = ex("kit")
        k["ui"]["mount"] = "body"
        self.assertFalse(models.is_valid("kit", k))


class ModelRoundTrip(unittest.TestCase):
    def test_task_roundtrip(self):
        for name in ("task.local", "task.notion"):
            with self.subTest(name):
                data = ex(name)
                task = models.Task.from_dict(data)
                self.assertEqual(task.to_dict(), data)
                models.assert_valid("task", task.to_dict())

    def test_local_task_dict_has_no_external_id(self):
        self.assertNotIn("externalId", models.Task.from_dict(ex("task.local")).to_dict())

    def test_other_roundtrips(self):
        for name, cls in (
            ("bot-session", models.BotSession),
            ("task-binding", models.TaskBinding),
            ("task-binding.engine-level", models.TaskBinding),
            ("wip-summary", models.WipSummary),
        ):
            with self.subTest(name):
                data = ex(name)
                self.assertEqual(cls.from_dict(data).to_dict(), data)

    def test_snapshot_roundtrip(self):
        for name in ("snapshot.first-boot", "snapshot.populated"):
            with self.subTest(name):
                data = ex(name)
                snap = models.Snapshot.from_dict(data)
                self.assertEqual(snap.to_dict(), data)
                models.assert_valid("snapshot", snap.to_dict())

    def test_default_snapshot_is_valid(self):
        snap = models.Snapshot(rev=0, generated_at="2026-01-15T09:00:00Z")
        models.assert_valid("snapshot", snap.to_dict())


if __name__ == "__main__":
    unittest.main()
