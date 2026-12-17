"""MVP.6: the living Dungeon's rules. No Tk.

The base cast (``cast:claude``, ``cast:cursor``) is always on the map, with or without a CLI open. Task links
(``vault.task_links``) place it: an AI's first linked session moves that AI's avatar to its task's room, each further
session of the same AI working in parallel gets a clone (``cast:claude:2``), gone when its link ends. Idle bots patrol
the corridors and now and then two of them fight (``Brawl``): the loser falls and rises in the cemetery
``RESPAWN_S`` later. ``World`` holds it all and does nothing while the Dungeon is hidden.
"""

from __future__ import annotations

import random
import zlib
from dataclasses import dataclass

CLIS = ("claude", "cursor")
NAMES = {"claude": "Claude", "cursor": "Cursor"}
SKINS = {"claude": "caine", "cursor": "frost_wanderer"}
PREFIX = "cast:"
MAX_CLONES = 3
RESPAWN_S = 20.0
GAP_S = (18.0, 36.0)  # between two fights
CLASH_S = 2.4
HIT_S = 0.4
FALL_S = 1.1
RISE_S = 1.4
CHEER_S = 0.9
PATROL_S = 34.0  # one patrol leg: out to a corridor, then home
OUT_S = 13.0
WORKING = ("busy", "thinking", "subagent")
HELD = ("blocked", "error")


@dataclass(frozen=True)
class Member:
    cli: str
    rel: str = ""
    clone: bool = False


def base_id(cli: str) -> str:
    return PREFIX + cli


def is_cast(aid: str) -> bool:
    return str(aid).startswith(PREFIX)


def is_clone(aid: str) -> bool:
    return is_cast(aid) and str(aid).count(":") == 2


def cli_of(aid: str) -> str:
    return str(aid)[len(PREFIX):].split(":")[0] if is_cast(aid) else ""


class Cast:
    """Which avatar stands for which session: the base for the first, then clones; kept until the link ends."""

    def __init__(self) -> None:
        self._slots: dict[str, tuple[str, str]] = {}  # aid -> (cli, session)

    def update(self, links) -> dict[str, Member]:
        first: dict[tuple[str, str], float] = {}
        newest: dict[tuple[str, str], tuple[float, str]] = {}
        for row in links:
            if row.get("cli") not in CLIS:
                continue
            key = (row["cli"], row["session"])
            first[key] = min(first.get(key, row["at"]), row["at"])
            if key not in newest or row["at"] >= newest[key][0]:
                newest[key] = (row["at"], row["rel"])
        self._slots = {aid: key for aid, key in self._slots.items() if key in newest}
        taken = {key for key in self._slots.values()}
        for key in sorted(first, key=lambda k: (first[k], k)):
            if key in taken:
                continue
            for n in range(1, MAX_CLONES + 2):
                aid = base_id(key[0]) + ("" if n == 1 else f":{n}")
                if aid not in self._slots:
                    self._slots[aid] = key
                    break
        out = {base_id(cli): Member(cli) for cli in CLIS}
        for aid, key in self._slots.items():
            out[aid] = Member(key[0], newest[key][1], is_clone(aid))
        return out


def rooms(members: dict[str, Member], rooms_by_rel: dict[str, str]) -> dict[str, str]:
    """Each linked member's task room; a link whose task has no room on the map keeps its avatar home."""
    return {aid: rooms_by_rel[m.rel] for aid, m in members.items() if m.rel and m.rel in rooms_by_rel}


def agents(members: dict[str, Member], rooms_by_rel: dict[str, str], now: float, born: float) -> dict:
    """The cast as map agents: bots to every view that skips bots (no HUD row, no CLI count, no desktop escape)."""
    from cli_avatars.model.agent import AgentInfo

    out = {}
    placed = rooms(members, rooms_by_rel)
    for aid, m in members.items():
        n = aid.rsplit(":", 1)[-1] if m.clone else ""
        info = AgentInfo(agent_id=aid, name=f"{NAMES[m.cli]} {n}".strip(), skin=SKINS[m.cli], source="bot",
                         last_seen=now if aid in placed else born)
        info.task_title = placed.get(aid, "")
        info.cast = m.cli
        info.clone = m.clone
        out[aid] = info
    return out


def idle_bots(agents: dict, routed: set) -> set[str]:
    """The owner's bots free to patrol and fight: idle, on no task, not walked to a task by the board."""
    out = set()
    for aid, agent in agents.items():
        if getattr(agent, "source", "") != "bot" or is_cast(aid) or getattr(agent, "parent_id", None):
            continue
        if getattr(agent, "status", "") in WORKING + HELD or getattr(agent, "failed", False):
            continue
        if getattr(agent, "task_title", "") or aid in routed:
            continue
        out.add(aid)
    return out


def grave_room(names) -> str | None:
    """The cemetery's room when the map has one."""
    from cli_avatars.app.mvp_rooms import GRAVE_NAME

    return GRAVE_NAME if GRAVE_NAME in list(names) else None


def patrol(aid: str, now: float, corridors: list[str]) -> str | None:
    """The corridor ``aid`` walks to in this leg of its patrol, else None (home)."""
    if not corridors:
        return None
    s = now / PATROL_S + zlib.crc32(aid.encode()) / 2**32
    leg = int(s)
    if (s - leg) * PATROL_S >= OUT_S:
        return None
    return corridors[zlib.crc32(f"{aid}|{leg}".encode()) % len(corridors)]


@dataclass
class Fight:
    a: str
    b: str
    start: float
    clash: float
    loser: str

    @property
    def winner(self) -> str:
        return self.b if self.loser == self.a else self.a


class Brawl:
    """At most one fight at a time between two idle bots; the loser lies dead ``respawn_s`` and rises again."""

    def __init__(self, seed: int = 0, first: float | None = None, gap=GAP_S, respawn_s: float = RESPAWN_S) -> None:
        self.rng = random.Random(seed)
        self.gap, self.respawn_s, self.first = gap, float(respawn_s), first
        self.fight: Fight | None = None
        self.dead: dict[str, float] = {}
        self.risen: dict[str, float] = {}
        self.cheer: tuple[str, float] | None = None
        self._next: float | None = None
        self._hits = -1

    def out(self, now: float) -> set[str]:
        """Bots that cannot fight now: dead or still rising."""
        return set(self.dead) | {aid for aid, at in self.risen.items() if now - at < RISE_S}

    def step(self, idle: set, now: float, meet) -> list[tuple[str, str]]:
        """Advance to ``now``; ``meet(a, b, now)`` walks two bots to blows and gives the seconds it takes (None: no)."""
        events = []
        for aid, at in list(self.dead.items()):
            if now >= at + self.respawn_s:
                del self.dead[aid]
                self.risen[aid] = now
                events.append(("rise", aid))
        self.risen = {aid: at for aid, at in self.risen.items() if now - at < RISE_S + 1.0}
        if self._next is None:
            self._next = now + (self.first if self.first is not None else self.rng.uniform(*self.gap))
        fight = self.fight
        if fight is not None and not {fight.a, fight.b} <= set(idle):
            self.fight, self._next = None, now + self.rng.uniform(*self.gap)
            events.append(("part", fight.a))
        elif fight is not None and now >= fight.clash:
            n = int((now - fight.clash) / HIT_S)
            if now >= fight.clash + CLASH_S:
                self.fight, self._next = None, now + self.rng.uniform(*self.gap)
                self.dead[fight.loser] = now
                self.cheer = (fight.winner, now)
                events += [("die", fight.loser), ("win", fight.winner)]
            elif n != self._hits:
                self._hits = n
                events.append(("hit", fight.b if n % 2 == 0 else fight.a))
        if self.fight is None and now >= self._next:
            ready = sorted(set(idle) - self.out(now))
            if len(ready) < 2:
                self._next = now + 1.0
                return events
            a, b = self.rng.sample(ready, 2)
            took = meet(a, b, now)
            if took is None:
                self._next = now + 1.0
                return events
            self.fight = Fight(a, b, now, now + float(took), self.rng.choice((a, b)))
            self._hits = -1
            events += [("start", a), ("start", b)]
        return events

    def phase(self, aid: str, now: float) -> tuple[str, float]:
        """``(phase, k)``: walk, strike, hit, fall, dead, rise, cheer or ``""``; ``k`` runs 0 to 1 through it."""
        fight = self.fight
        if fight is not None and aid in (fight.a, fight.b):
            if now < fight.clash:
                return "walk", (now - fight.start) / max(1e-6, fight.clash - fight.start)
            t = (now - fight.clash) / HIT_S
            hitter = fight.a if int(t) % 2 == 0 else fight.b
            return ("strike" if aid == hitter else "hit"), t - int(t)
        if aid in self.dead:
            t = now - self.dead[aid]
            return ("fall", t / FALL_S) if t < FALL_S else ("dead", t / self.respawn_s)
        if aid in self.risen and now - self.risen[aid] < RISE_S:
            return "rise", (now - self.risen[aid]) / RISE_S
        if self.cheer is not None and self.cheer[0] == aid and now - self.cheer[1] < CHEER_S:
            return "cheer", (now - self.cheer[1]) / CHEER_S
        return "", 0.0


class World:
    """The cast, its links and the brawl; ``step`` runs from the shown Dungeon's paint, never while minimized."""

    def __init__(self, seed: int = 0, first: float | None = None, respawn_s: float = RESPAWN_S) -> None:
        self.cast = Cast()
        self.brawl = Brawl(seed, first, respawn_s=respawn_s)
        self.members = self.cast.update([])
        self.rooms_by_rel: dict[str, str] = {}
        self.born: float | None = None
        self.ticks = 0
        self._stamp: object = object()

    def join(self, frame: dict, now: float) -> None:
        """Add the cast to a tick's agents; reads nothing."""
        if self.born is None:
            self.born = now
        frame.update(agents(self.members, self.rooms_by_rel, now, self.born))

    def step(self, load, agents_now: dict, routed: set, now: float, meet, hidden: bool = False,
             stamp: object = None, rooms_by_rel: dict | None = None) -> list[tuple[str, str]]:
        """One shown frame: links again when ``stamp`` changed (``load()`` gives them), then the brawl."""
        if hidden:
            return []
        self.ticks += 1
        if stamp is None or stamp != self._stamp:
            self._stamp = stamp
            self.members = self.cast.update(load())
        if rooms_by_rel is not None:
            self.rooms_by_rel = rooms_by_rel
        return self.brawl.step(idle_bots(agents_now, routed), now, meet)
