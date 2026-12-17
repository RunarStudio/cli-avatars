"""MVP increment 6: the living Dungeon. Base cast, task links placing it, clones, idle bot fights, cemetery respawn.
Logic only: no Tk."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cli_avatars.app import av_roster, living, mvp_rooms  # noqa: E402
from cli_avatars.model.agent import AgentInfo  # noqa: E402


def link(rel: str, cli: str, session: str, at: float) -> dict:
    return {"rel": rel, "cli": cli, "session": session, "at": at}


def bot(name: str, status: str = "idle", task: str = "") -> AgentInfo:
    info = AgentInfo(agent_id=f"bot:{name}", name=name, status=status, source="bot", project="crew")
    info.task_title = task
    return info


ROOMS = {"1-Projects/faro/tasks/aceite.md": "Subir el aceite", "1-Projects/faro/tasks/mapa.md": "Mapa de la costa",
         "2-Areas/huerto/tasks/regar.md": "Regar tomates"}


class CastTest(unittest.TestCase):
    def test_base_cast_with_zero_sessions(self):
        cast = living.Cast()
        members = cast.update([])
        self.assertEqual(set(members), {"cast:claude", "cast:cursor"})
        agents = living.agents(members, ROOMS, now=100.0, born=10.0)
        self.assertEqual({a.name for a in agents.values()}, {"Claude", "Cursor"})
        for agent in agents.values():
            self.assertEqual(agent.status, "idle")
            self.assertEqual(agent.source, "bot")  # never counted as a CLI session, never a desktop escapee
            self.assertEqual(agent.last_seen, 10.0)  # quiet since start: it strolls to idle objects and the park

    def test_cast_looks(self):
        agents = living.agents(living.Cast().update([]), ROOMS, now=0.0, born=0.0)
        self.assertEqual(av_roster.kind_of(agents["cast:cursor"]), av_roster.CURSOR)
        self.assertEqual(av_roster.look_for(agents["cast:cursor"], {}).skin, "frost_wanderer")
        self.assertEqual(av_roster.kind_of(agents["cast:claude"]), av_roster.ORCHESTRATOR)
        self.assertNotEqual(av_roster.kind_of(bot("Pip")), av_roster.CURSOR)

    def test_link_moves_the_existing_avatar(self):
        cast = living.Cast()
        members = cast.update([link("1-Projects/faro/tasks/aceite.md", "claude", "s-one", 50.0)])
        self.assertEqual(set(members), {"cast:claude", "cast:cursor"})
        self.assertEqual(members["cast:claude"].rel, "1-Projects/faro/tasks/aceite.md")
        self.assertEqual(members["cast:cursor"].rel, "")
        agents = living.agents(members, ROOMS, now=100.0, born=10.0)
        self.assertEqual(living.rooms(members, ROOMS), {"cast:claude": "Subir el aceite"})
        self.assertEqual(agents["cast:claude"].last_seen, 100.0)  # at work: no idle stroll pulls it out
        self.assertEqual(agents["cast:claude"].task_title, "Subir el aceite")

    def test_second_parallel_session_is_a_clone_gone_with_its_link(self):
        cast = living.Cast()
        one = link("1-Projects/faro/tasks/aceite.md", "claude", "s-one", 50.0)
        two = link("2-Areas/huerto/tasks/regar.md", "claude", "s-two", 60.0)
        members = cast.update([one, two])
        self.assertEqual(set(members), {"cast:claude", "cast:claude:2", "cast:cursor"})
        self.assertEqual(members["cast:claude:2"].rel, "2-Areas/huerto/tasks/regar.md")
        self.assertTrue(members["cast:claude:2"].clone)
        self.assertFalse(members["cast:claude"].clone)
        agents = living.agents(members, ROOMS, now=100.0, born=10.0)
        self.assertEqual(agents["cast:claude:2"].name, "Claude 2")
        self.assertEqual(living.rooms(members, ROOMS)["cast:claude:2"], "Regar tomates")
        self.assertTrue(living.is_clone("cast:claude:2"))
        members = cast.update([one])
        self.assertNotIn("cast:claude:2", members)
        self.assertEqual(members["cast:claude"].rel, "1-Projects/faro/tasks/aceite.md")

    def test_base_link_ending_leaves_the_clone_where_it_works(self):
        cast = living.Cast()
        one = link("1-Projects/faro/tasks/aceite.md", "claude", "s-one", 50.0)
        two = link("2-Areas/huerto/tasks/regar.md", "claude", "s-two", 60.0)
        cast.update([one, two])
        members = cast.update([two])
        self.assertEqual(members["cast:claude"].rel, "")
        self.assertEqual(members["cast:claude:2"].rel, "2-Areas/huerto/tasks/regar.md")

    def test_one_session_on_two_tasks_stands_in_its_newest(self):
        members = living.Cast().update([link("1-Projects/faro/tasks/aceite.md", "cursor", "c-1", 50.0),
                                        link("1-Projects/faro/tasks/mapa.md", "cursor", "c-1", 70.0)])
        self.assertEqual(set(members), {"cast:claude", "cast:cursor"})
        self.assertEqual(members["cast:cursor"].rel, "1-Projects/faro/tasks/mapa.md")

    def test_clones_are_capped_and_grok_links_add_none(self):
        rows = [link(f"t/{i}.md", "claude", f"s-{i}", float(i)) for i in range(10)]
        rows.append(link("t/g.md", "grok", "g-1", 3.0))
        members = living.Cast().update(rows)
        self.assertEqual(len([m for m in members if m.startswith("cast:claude")]), 1 + living.MAX_CLONES)
        self.assertFalse(any("grok" in m for m in members))

    def test_a_link_to_a_room_not_on_the_map_keeps_it_home(self):
        members = living.Cast().update([link("gone/old.md", "claude", "s-one", 1.0)])
        self.assertEqual(living.rooms(members, ROOMS), {})


class IdleTest(unittest.TestCase):
    def test_only_idle_unlinked_bots_fight(self):
        agents = {"bot:a": bot("a"), "bot:b": bot("b", status="busy"), "bot:c": bot("c", task="Pulir"),
                  "bot:d": bot("d"), "bot:e": bot("e", status="blocked"),
                  "cast:claude": living.agents(living.Cast().update([]), {}, 0.0, 0.0)["cast:claude"],
                  "abc": AgentInfo(agent_id="abc", name="Claude-abc", source="claude")}
        self.assertEqual(living.idle_bots(agents, routed={"bot:d"}), {"bot:a"})
        self.assertEqual(living.idle_bots(agents, routed=set()), {"bot:a", "bot:d"})


def meet(_a, _b, _now):
    return 2.0


class BrawlTest(unittest.TestCase):
    def brawl(self) -> living.Brawl:
        return living.Brawl(seed=7, first=1.0)

    def run_fight(self, brawl, idle, start=0.0, until=None):
        events, t = [], start
        while t <= (until if until is not None else start + 30.0):
            events += [(t, *e) for e in brawl.step(set(idle), t, meet)]
            t = round(t + 0.1, 3)
        return events

    def test_two_idle_bots_fight_and_one_dies(self):
        brawl = self.brawl()
        events = self.run_fight(brawl, {"bot:a", "bot:b"}, until=8.0)
        kinds = [e[1] for e in events]
        self.assertIn("start", kinds)
        self.assertIn("hit", kinds)
        died = [e for e in events if e[1] == "die"]
        self.assertEqual(len(died), 1)
        self.assertIn(died[0][2], {"bot:a", "bot:b"})
        start = next(e[0] for e in events if e[1] == "start")
        self.assertAlmostEqual(died[0][0], start + 2.0 + living.CLASH_S, delta=0.11)

    def test_no_fight_with_one_idle_bot(self):
        events = self.run_fight(self.brawl(), {"bot:a"}, until=60.0)
        self.assertEqual(events, [])

    def test_a_fighter_called_to_work_ends_the_fight_unharmed(self):
        brawl = self.brawl()
        events = self.run_fight(brawl, {"bot:a", "bot:b"}, until=1.5)
        self.assertIsNotNone(brawl.fight)
        events += self.run_fight(brawl, {"bot:a"}, start=1.6, until=10.0)
        self.assertNotIn("die", [e[1] for e in events])
        self.assertIsNone(brawl.fight)
        self.assertEqual(brawl.phase("bot:a", 10.0), ("", 0.0))

    def test_respawn_in_the_cemetery_at_20_s(self):
        brawl = self.brawl()
        events = self.run_fight(brawl, {"bot:a", "bot:b"}, until=8.0)
        died_at, loser = next((e[0], e[2]) for e in events if e[1] == "die")
        self.assertEqual(living.RESPAWN_S, 20.0)
        self.assertEqual(brawl.phase(loser, died_at + 0.5)[0], "fall")
        self.assertEqual(brawl.phase(loser, died_at + 19.9)[0], "dead")
        self.assertNotIn(loser, living.idle_bots({loser: bot(loser[4:])}, set()) - brawl.out(died_at + 5.0))
        later = self.run_fight(brawl, {"bot:a", "bot:b"}, start=died_at + 0.1, until=died_at + 19.9)
        self.assertNotIn(("rise", loser), [(e[1], e[2]) for e in later])
        rise = brawl.step({"bot:a", "bot:b"}, died_at + 20.0, meet)
        self.assertIn(("rise", loser), rise)
        self.assertEqual(brawl.phase(loser, died_at + 20.1)[0], "rise")
        self.assertEqual(living.grave_room(["Atelier", mvp_rooms.GRAVE_NAME]), mvp_rooms.GRAVE_NAME)
        self.assertIsNone(living.grave_room(["Atelier"]))

    def test_dead_bot_does_not_fight_until_risen(self):
        brawl = living.Brawl(seed=3, first=1.0, gap=(1.0, 1.0))
        events = self.run_fight(brawl, {"bot:a", "bot:b", "bot:c"}, until=40.0)
        for t, kind, aid in events:
            if kind != "start":
                continue
            for d_t, d_kind, d_aid in events:
                if d_kind == "die" and d_aid == aid and d_t < t:
                    self.assertGreaterEqual(t, d_t + living.RESPAWN_S)

    def test_strikes_alternate_with_hit_flashes(self):
        brawl = self.brawl()
        events = self.run_fight(brawl, {"bot:a", "bot:b"}, until=1.0)
        fight = brawl.fight
        clash = fight.clash
        a, b = brawl.phase(fight.a, clash + 0.05), brawl.phase(fight.b, clash + 0.05)
        self.assertEqual({a[0], b[0]}, {"strike", "hit"})
        a2 = brawl.phase(fight.a, clash + living.HIT_S + 0.05)
        self.assertNotEqual(a[0], a2[0])
        self.assertEqual(brawl.phase(fight.a, fight.start + 0.5)[0], "walk")
        self.assertTrue(events)

    def test_respawn_constant_is_configurable(self):
        brawl = living.Brawl(seed=7, first=1.0, respawn_s=5.0)
        events = self.run_fight(brawl, {"bot:a", "bot:b"}, until=20.0)
        died_at = next(e[0] for e in events if e[1] == "die")
        rose_at = next(e[0] for e in events if e[1] == "rise")
        self.assertAlmostEqual(rose_at - died_at, 5.0, delta=0.11)


class HiddenTest(unittest.TestCase):
    def test_minimized_world_does_not_tick(self):
        reads = []
        world = living.World(seed=1, first=0.5)
        load = lambda: reads.append(1) or []  # noqa: E731
        agents = {"bot:a": bot("a"), "bot:b": bot("b")}
        for i in range(100):
            world.step(load, agents, set(), i * 0.1, meet, hidden=True)
        self.assertEqual(reads, [])
        self.assertEqual(world.ticks, 0)
        self.assertIsNone(world.brawl.fight)
        world.step(load, agents, set(), 10.0, meet, hidden=False)
        self.assertEqual(world.ticks, 1)
        self.assertEqual(len(reads), 1)

    def test_join_adds_the_cast_without_reading(self):
        world = living.World()
        frame = {"bot:a": bot("a")}
        world.join(frame, now=5.0)
        self.assertIn("cast:claude", frame)
        self.assertIn("cast:cursor", frame)
        self.assertIn("bot:a", frame)

    def test_links_are_read_again_only_when_they_change(self):
        world = living.World()
        reads = []
        stamp = {"v": 1}

        def load():
            reads.append(1)
            return [link("1-Projects/faro/tasks/aceite.md", "claude", "s-one", 1.0)]

        for t in range(5):
            world.step(load, {}, set(), float(t), meet, stamp=stamp["v"])
        self.assertEqual(len(reads), 1)
        stamp["v"] = 2
        world.step(load, {}, set(), 6.0, meet, stamp=stamp["v"])
        self.assertEqual(len(reads), 2)
        self.assertEqual(world.members["cast:claude"].rel, "1-Projects/faro/tasks/aceite.md")


if __name__ == "__main__":
    unittest.main()
