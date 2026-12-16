"""Session poll, the event bus, bubbles, and meetings.

``CLAUDE_DIR`` is a class attribute and is read again on every scan so it
can be patched. ``_grok_config`` is set from outside after construction.
The overlay starts the scan thread. This module does not.
"""

import re
import threading
import time
from typing import Optional

from activity import ActivityBoard, activity_demo_enabled
from bubbles import BubbleBoard
from cli_avatars.model.agent import AgentInfo, S
from cli_avatars.tuning import REAL_SESSION_SKINS, TUNING
from events import (
    EventBus,
    EventSource,
    PollingSource,
    StateEvent,
    agent_key,
    merge_with_events,
)
from meetings import MeetingBoard
from rooms import project_folder
from sessions import (
    GROK_SKIN_SENTINEL,
    ClaudeJsonlSource,
    CompositeSource,
    default_sources,
    grok_appearance,
    grok_skin_id,
    merge_id,
)

#: Minimized or in the tray: the session poll runs this many times less often.
HIDDEN_SLOWDOWN = 4
#: With no session change the process walk is skipped, but never for longer than this.
PROC_RESCAN_S = 30.0


def _activity_demo_agents() -> list[AgentInfo]:
    """Three orchestrators for the activity-bubble check. No prompt text."""
    return [
        AgentInfo(
            agent_id="demo-read", name="Caine", status="busy", tool="Read",
            file="TASKS.md", is_demo=True, skin="amongo", source="demo",
        ),
        AgentInfo(
            agent_id="demo-think", name="Mira", status="thinking",
            is_demo=True, skin="meowatar", source="demo",
        ),
        AgentInfo(
            agent_id="demo-subs", name="Orch", status="subagent", subagents=3,
            is_demo=True, skin="caine", source="demo",
        ),
    ]


REST_WALK_S = 30.0


class SessionScanner:
    CLAUDE_DIR = ClaudeJsonlSource.DEFAULT_DIR

    def __init__(self, sources=None, event_port: Optional[int] = None, listen: bool = True):
        self._agents: dict[str,AgentInfo] = {}
        self._lock    = threading.Lock()
        self._tick    = 0
        self._skin_idx = 0   # cycles through REAL_SESSION_SKINS for new sessions
        # IDLE-DUNGEON: at rest the process walk is skipped until the sessions change or REST_WALK_S.
        self.resting = False
        self._walk_sig: tuple = ()
        self._walk_at = 0.0
        self._pids: dict[str, tuple[int, str]] = {}
        # RESOURCE-SAFETY: set from the Tk tick; the poll slows down while the Dungeon is hidden.
        self.hidden = False
        self._proc_seen: dict[int, Optional[tuple[str, str]]] = {}
        self._proc_sig: Optional[tuple] = None
        self._proc_at = 0.0
        self._proc_map: dict[str, tuple[int, str]] = {}
        # Built-in sources. Claude is retargeted each scan so CLAUDE_DIR stays live.
        # Grok runs beside it (see default_sources) when its sessions folder exists.
        self._claude_source: Optional[ClaudeJsonlSource] = None
        if sources is None:
            sources = default_sources()
            self._claude_source = next(
                (src for src in sources if isinstance(src, ClaudeJsonlSource)),
                None,
            )
        # Poll results and UDP events both feed the bus. With no UDP events,
        # merge_with_events returns the polled list unchanged.
        self.bus = EventBus()
        self.bubbles = BubbleBoard()
        self.activity = ActivityBoard()
        self.bus.subscribe(self._on_bus_event)
        self.bus.subscribe(self.bubbles.on_event)
        self.bus.subscribe(self.activity.on_event)
        # F4: chat between two avatars plans a walk. Bubbles stay on this bus too.
        self.meetings = MeetingBoard()
        self.bus.subscribe(self.meetings.on_event)
        self._events: Optional[EventSource] = None
        self._source = PollingSource(self.bus, CompositeSource(sources))
        if listen:
            try:
                self._events = EventSource(self.bus, port=event_port)
                print(f"[INFO] Events: 127.0.0.1:{self._events.port}")
            except Exception as exc:
                print(f"[WARN] Event listener not started ({exc}). Polling still works.")
                self._events = None

    def get_agents(self) -> dict:
        with self._lock:
            return dict(self._agents)

    def interval(self) -> float:
        return TUNING.session_scan_rate * (HIDDEN_SLOWDOWN if self.hidden else 1)

    def loop(self) -> None:
        while True:
            self._scan()
            time.sleep(self.interval())

    def _on_bus_event(self, event):
        """Apply a UDP state immediately. Poll publishes are ignored here."""
        if not isinstance(event, StateEvent) or event.origin != "udp":
            return
        aid = agent_key(event.source, event.session_id)
        with self._lock:
            agent = self._agents.get(aid)
            if agent is None or agent.is_demo:
                return
            if event.ts < agent.last_seen:
                return
            agent.status = event.state
            agent.last_seen = event.ts
            agent.source = event.source

    def _apply_event_rows(self, found: dict):
        if self._events is None:
            return
        for info in self._events.scan():
            key = merge_id(info)
            agent = found.get(key)
            if agent is None or agent.is_demo:
                continue
            if info.last_seen >= agent.last_seen:
                agent.status = info.status
                agent.last_seen = info.last_seen
                if info.source:
                    agent.source = info.source

    def _scan(self):
        self._tick += 1
        if self._claude_source is not None:
            self._claude_source.directory = self.CLAUDE_DIR
        found: dict[str, AgentInfo] = {}
        infos = self._source.scan()
        if self._events is not None:
            infos = merge_with_events(infos, self._events.scan())

        for info in infos:
            found[info.agent_id] = AgentInfo(
                agent_id=info.agent_id,
                name=info.name,
                status=info.status, tool=info.tool, subagents=info.subagents,
                last_seen=info.last_seen,
                skin=info.skin, is_demo=info.is_demo,
                workspace_hash=info.workspace_hash, pid=info.pid,
                source=info.source, project=info.project,
                parent_id=info.parent_id, failed=info.failed,
                file=getattr(info, "file", "") or "")

        # No real sessions → single idle demo avatar (hue assigned at spawn)
        if not found and not activity_demo_enabled():
            found["demo"] = AgentInfo(
                agent_id="demo", name="Caine",
                status=S.IDLE, skin="amongo",
                subagents=TUNING.test_subagents, is_demo=True,
                source="")
        if activity_demo_enabled():
            for agent in _activity_demo_agents():
                found[agent.agent_id] = agent

        if self._walk_due(found):
            self._match_pids(found)
            self._pids = {aid: (ai.pid, ai.project) for aid, ai in found.items()}
        else:
            for aid, ai in found.items():
                ai.pid, project = self._pids.get(aid, (0, ""))
                ai.project = ai.project or project

        # Drop Claude sessions with no live process — avoids ghost avatars.
        # Grok has no pid match here; staleness already drops closed sessions.
        # When nothing has a pid (no Claude process), every session stays.
        if any(ai.pid for ai in found.values()):
            found = {
                aid: ai for aid, ai in found.items()
                if ai.is_demo or ai.pid or ai.source == "grok"
            }

        with self._lock:
            self._apply_event_rows(found)
            for aid, new_a in found.items():
                old = self._agents.get(aid)
                if old and not old.is_demo and not new_a.is_demo:
                    new_a.skin = old.skin   # preserve existing skin across scans
                    if old.pid:
                        new_a.pid = old.pid
                    if not new_a.project and old.project:
                        new_a.project = old.project
                elif not new_a.is_demo and new_a.skin == "__new__":
                    new_a.skin = REAL_SESSION_SKINS[self._skin_idx % len(REAL_SESSION_SKINS)]
                    self._skin_idx += 1
                elif not new_a.is_demo and new_a.skin == GROK_SKIN_SENTINEL:
                    # TODO(Caine art): hue stand-in until the Grok sheet exists.
                    base, hue = grok_appearance(getattr(self, "_grok_config", None))
                    new_a.skin = grok_skin_id(base, hue)
            self._agents = found

    def _walk_due(self, found: dict) -> bool:
        """IDLE-DUNGEON: at rest (``resting``, set by the Dungeon) the process walk runs only when the sessions
        change, or every ``REST_WALK_S``; the last walk's pids stand in between."""
        now, sig = time.monotonic(), tuple(sorted(found))
        if self.resting and sig == self._walk_sig and now - self._walk_at < REST_WALK_S:
            return False
        self._walk_sig, self._walk_at = sig, now
        return True

    def _match_pids(self, found: dict):
        """Claude processes by workspace. The walk is skipped while no session changed (up to ``PROC_RESCAN_S``)."""
        sig = tuple(sorted((a.agent_id, a.workspace_hash) for a in found.values() if not a.is_demo))
        now = time.monotonic()
        if sig != self._proc_sig or now - self._proc_at >= PROC_RESCAN_S:
            try:
                self._proc_map = self._walk_processes()
            except Exception:
                self._proc_map = {}
            self._proc_sig, self._proc_at = sig, now
        for ai in found.values():
            hit = self._proc_map.get((ai.workspace_hash or "").lower())
            if hit:
                ai.pid = hit[0]  # all sessions in same workspace share pid
                if hit[1] and not ai.project:
                    ai.project = hit[1]

    def _walk_processes(self) -> dict[str, tuple[int, str]]:
        """Names only for every process; command line and folder are read once per new node or claude pid."""
        import psutil

        seen: dict[int, Optional[tuple[str, str]]] = {}
        for proc in psutil.process_iter(['pid', 'name']):
            pid = proc.info['pid']
            if pid in self._proc_seen:
                seen[pid] = self._proc_seen[pid]
                continue
            seen[pid] = None
            name = (proc.info['name'] or '').lower()
            if 'node' not in name and 'claude' not in name:
                continue
            try:
                if 'claude' not in ' '.join(proc.cmdline() or []).lower():
                    continue
                cwd = proc.cwd()
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                continue
            if cwd:
                seen[pid] = (re.sub(r'[^a-zA-Z0-9]', '-', str(cwd).lower()), project_folder(cwd))
        self._proc_seen = seen
        return {hit[0]: (pid, hit[1]) for pid, hit in seen.items() if hit}
