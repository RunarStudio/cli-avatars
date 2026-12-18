"""MVP increment 3: a Dungeon room per open vault task, grouped by PARA project or area, with the column's turn. No Tk."""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cli_avatars.app import biome, map_edit, map_file, mvp_rooms, mvp_tasks, room_title, vault_atelier  # noqa: E402
from cli_avatars.app import session_rooms as sr  # noqa: E402


def _note(path: Path, **meta) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    head = ["---", *[f"{key}: {value}" for key, value in meta.items()], "---", "", f"# {meta.get('title', '')}", ""]
    path.write_text("\n".join(head), encoding="utf-8")


def seed(root: Path) -> None:
    """Two projects, an area, a flat project note and a closed task: made-up names only."""
    faro = root / "1-Projects" / "faro" / "tasks"
    _note(faro / "pulir-lente.md", title="Pulir la lente", status="blocked", waiting="un visto bueno")
    _note(faro / "aceite.md", title="Subir el aceite", status="doing", taken_by="claude")
    _note(faro / "mapa.md", title="Mapa de la costa", status="todo")
    molino = root / "10 - Projects" / "molino" / "tasks"
    _note(molino / "aspas.md", title="Reparar las aspas", status="in_progress")
    _note(molino / "viejo.md", title="Cartel viejo", status="done")
    _note(root / "2-Areas" / "huerto" / "tasks" / "regar.md", title="Regar tomates", status="todo")
    _note(root / "1-Projects" / "Project - Puente.md", title="Puente colgante", status="review")


class _Vault(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp)
        self.root = Path(tmp) / "vault"
        seed(self.root)
        env = mock.patch.dict(os.environ, {"CLI_AVATARS_DATA_DIR": str(Path(tmp) / "data")})
        env.start()
        self.addCleanup(env.stop)
        vault_atelier.use_mvp(True)
        self.addCleanup(vault_atelier.use_mvp, False)
        self.column = [t for t in mvp_tasks.load_tasks(self.root) if mvp_tasks.bucket(t) != mvp_tasks.CLOSED]

    def built(self) -> dict:
        tasks, groups = vault_atelier.read(self.root)
        plan = map_file.read(self.root)
        spots = vault_atelier.lay(tasks, groups, plan)
        return vault_atelier.layout(tasks, spots, groups, vault_atelier.task_sizes(plan),
                                    mvp_rooms.biomes(self.root, groups))


class ReadTests(_Vault):
    def test_one_room_per_open_task_of_the_column(self):
        tasks, _groups = vault_atelier.read(self.root)
        self.assertEqual(sorted(t.title for t in tasks if not t.slug.startswith("~")),
                         sorted(mvp_tasks.preview(t)["title"] for t in self.column))
        self.assertNotIn("Cartel viejo", [t.title for t in tasks])
        self.assertEqual(len({t.slug for t in tasks}), len(tasks))

    def test_detail_finds_a_room_task(self):
        self.assertEqual(mvp_rooms.rel_of(self.root, "Pulir la lente"), "1-Projects/faro/tasks/pulir-lente.md")
        self.assertEqual(mvp_rooms.rel_of(self.root, "Cartel viejo"), "")
        self.assertEqual(mvp_rooms.rel_of(self.root, mvp_rooms.GRAVE_NAME), "")

    def test_groups_are_the_column_labels(self):
        tasks, groups = vault_atelier.read(self.root)
        by_title = {mvp_tasks.preview(t)["title"]: mvp_tasks.badge(t) for t in self.column}
        for task in tasks:
            self.assertEqual(task.project, by_title[task.title])
        self.assertEqual(sorted(groups), ["Areas · huerto", "Projects", "Projects · faro", "Projects · molino"])

    def test_turn_is_the_column_bucket(self):
        tasks, _groups = vault_atelier.read(self.root)
        by_title = {mvp_tasks.preview(t)["title"]: mvp_tasks.bucket(t) for t in self.column}
        self.assertEqual({t.title: t.turn for t in tasks}, by_title)
        self.assertEqual(by_title["Pulir la lente"], "te_toca")
        self.assertEqual(by_title["Subir el aceite"], "a_medias")
        self.assertEqual(by_title["Mapa de la costa"], mvp_tasks.BACKLOG)

    def test_nested_dungeon_folder_keeps_the_project(self):
        _note(self.root / "cli-avatars-dungeon" / "1-Projects" / "nido" / "tasks" / "ramas.md", title="Ramas")
        found = next(t for t in mvp_tasks.load_tasks(self.root) if t.title == "Ramas")
        self.assertEqual(mvp_tasks.badge(found), "Projects · nido")

    def test_legacy_vault_mode_reads_active_tasks_only(self):
        vault_atelier.use_mvp(False)
        tasks, _projects = vault_atelier.read(self.root)
        self.assertEqual(sorted(t.title for t in tasks), ["Subir el aceite"])


class LayoutTests(_Vault):
    def rooms(self) -> dict:
        return {r["name"]: r for r in self.built()["rooms"] if not r.get("corridor")}

    def test_task_rooms_hang_off_their_hall(self):
        rooms = self.rooms()
        self.assertEqual(rooms["Pulir la lente"]["parent"], "project:Projects · faro")
        self.assertEqual(rooms["Regar tomates"]["parent"], "project:Areas · huerto")
        self.assertEqual(rooms["Puente colgante"]["parent"], "project:Projects")
        self.assertEqual(rooms["Projects · faro"]["kind"], "project")

    def test_halls_and_rooms_say_their_group_and_turn(self):
        rooms = self.rooms()
        self.assertEqual(room_title.words(rooms["Projects · faro"], []), ("Projects", "faro"))
        self.assertEqual(room_title.words(rooms["Pulir la lente"], []), ("faro", "Pulir la lente", "te_toca"))
        self.assertEqual(room_title.words(rooms["Subir el aceite"], [])[2], "a_medias")
        self.assertEqual(room_title.words(rooms["Regar tomates"], [])[2], mvp_tasks.BACKLOG)

    def test_badge_draws_the_column_wording(self):
        plain = room_title.title_image("faro", "Pulir la lente")
        badged = room_title.title_image("faro", "Pulir la lente", turn="te_toca")
        self.assertGreater(badged.height, plain.height)
        self.assertEqual(mvp_rooms.TURN["te_toca"], "Te toca")
        self.assertEqual(mvp_rooms.TURN, dict(mvp_tasks.SECTIONS))

    def test_rooms_of_a_group_share_a_light(self):
        lights = {name: _lights(room) for name, room in self.rooms().items()}
        self.assertEqual(len(lights["Pulir la lente"]), 1)
        self.assertEqual(lights["Pulir la lente"], lights["Subir el aceite"])
        self.assertEqual(lights["Pulir la lente"], lights["Projects · faro"])
        self.assertNotEqual(lights["Pulir la lente"], lights["Reparar las aspas"])

    def test_rooms_stay_lit_at_rest_so_badges_read(self):
        from cli_avatars.app import rest

        lit = rest.lit_rooms(self.built(), ())
        self.assertTrue({"Pulir la lente", "Subir el aceite", "Mapa de la costa", "Projects · faro",
                         mvp_rooms.GRAVE_NAME} <= lit)

    def test_cemetery_is_on_the_map(self):
        graves = biome.rooms(self.built())
        self.assertEqual([r["name"] for r in graves], [mvp_rooms.GRAVE_NAME])
        self.assertTrue(graves[0]["biome_props"])

    def test_your_rooms_are_on_the_map_in_their_skin(self):
        model = sr.SessionRooms(sr.store_path())
        found = next(row for row in model.points() if row["id"] == sr.APOTHECARY and row["points"])
        self.assertEqual(model.add_room("Taller", "", "M", "moss-laboratory", sr.APOTHECARY, found["points"][0]), "")
        room = self.rooms()["Taller"]
        self.assertEqual(room["size"], [10, 8])
        self.assertEqual(_lights(room), {"b28-luz-verde"})
        self.assertEqual(room_title.words(room, [])[0], "Tu sala")

    def test_legacy_layout_has_no_words(self):
        vault_atelier.use_mvp(False)
        tasks, projects = vault_atelier.read(self.root)
        built = vault_atelier.layout(tasks, None, projects)
        self.assertFalse(any("words" in r for r in built["rooms"]))
        self.assertFalse(biome.rooms(built))


class MapFileTests(_Vault):
    def test_a_moved_task_room_survives_a_restart(self):
        slug = next(t.slug for t in vault_atelier.read(self.root)[0] if t.title == "Mapa de la costa")
        rid = f"task:{slug}"
        before = {r["id"]: r for r in map_edit.read(self.root)["rooms"]}[rid]["position"]
        target = None
        for du in range(4, 30, 2):
            target = [before[0] + du, before[1]]
            if map_edit.move(self.root, rid, target)["ok"]:
                break
        else:
            self.fail("no free spot for the move")
        self.assertEqual(map_file.read(self.root).pins()[rid], tuple(target))
        fresh = vault_atelier.AtelierRooms(self.root).layout(0.0)
        room = next(r for r in fresh["rooms"] if r.get("name") == "Mapa de la costa")
        self.assertEqual(room["origin"], target)

    def test_halls_and_the_cemetery_are_listed(self):
        rooms = {r["id"]: r for r in map_edit.read(self.root)["rooms"]}
        self.assertEqual(rooms["project:Projects · faro"]["kind"], "project")
        self.assertEqual(rooms["cementerio"]["kind"], "cementerio")
        self.assertFalse(map_edit.move(self.root, "cementerio", [60, 60])["ok"])


def _lights(room: dict) -> set:
    return {i["piece"] for i in room.get("structure") or [] if i.get("piece", "").startswith(("b27", "b28", "b29", "b30"))}


if __name__ == "__main__":
    unittest.main()
