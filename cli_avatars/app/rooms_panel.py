"""The tick's ``rooms`` slot: refreshes the Memory map and Tasks panels; live records for the chat; a topic opens its chat.

LEFT-COL: the left column (Topics dock) is gone; a room on the map opens its topic chat (``map_doors.room_chat``).
"""

from types import SimpleNamespace


def _rooms_records(self):
    """Top-level sessions, plus each live sub avatar as its own row."""
    records = list(self.scanner.get_agents().values())
    for subs in self.sub_avatars.values():
        for sv in subs:
            if sv._floating_away:
                continue
            agent = sv.agent
            records.append(SimpleNamespace(
                agent_id=agent.agent_id,
                name=agent.name,
                status=agent.status,
                source=agent.source,
                project=agent.project,
                parent_id=agent.parent_id,
                last_seen=sv.last_active,
                skin=agent.skin,
                is_demo=agent.is_demo,
                failed=agent.failed,
                subagents=0,
            ))
    return records


def _select_topic(self, topic_id: str) -> None:
    """Open this topic in the chat window. The id is a room name, not a command."""
    if not topic_id:
        return
    self._show_chat(topic_id=topic_id)


class RoomsPanel:
    """Kept as the tick's ``rooms`` slot."""

    def __init__(self, app):
        self.app = app

    def _rooms_records(self):
        return _rooms_records(self.app)

    def _select_topic(self, topic_id):
        return _select_topic(self.app, topic_id)

    def refresh(self, frame: object = None) -> None:
        panel = getattr(self.app, "_memmap_panel", None)
        if panel is not None:
            panel.refresh()
        tasks = getattr(self.app, "_tasks_panel", None)
        if tasks is not None:
            tasks.refresh()
