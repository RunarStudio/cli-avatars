"""IDLE-DUNGEON evidence: the whole map busy, at rest, at rest with one bot working, and the fades as GIFs.

Reuses ``shot_room_titles``' made-up vault and bots; a made-up Claude session is put to work by patching the scanner.
Under Xvfb:

    xvfb-run -a -s "-screen 0 2200x1200x24" python tools/shot_idle_dungeon.py <out folder>
"""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import shot_room_titles as base  # noqa: E402

W, H = 2100, 1120


def main() -> None:
    from PIL import ImageGrab

    from cli_avatars.model.agent import AgentInfo

    out = Path(sys.argv[1] if len(sys.argv) > 1 else "idle-dungeon")
    out.mkdir(parents=True, exist_ok=True)
    base.W, base.H = W, H
    app = base.stage()
    working = {"on": True}
    scan = app.scanner.get_agents
    worker = AgentInfo(agent_id="a1b2c3d4", name="Claude-a1b2", status="busy", tool="Edit", source="claude")
    app.scanner.get_agents = lambda: {**scan(), **({worker.agent_id: worker} if working["on"] else {})}
    camera = getattr(app.dungeon.scene, "_camera", None)
    if camera is not None:
        camera.home()
    base.settle(app, 6.0)
    top = app.root

    def grab(name: str | None = None):
        x, y = top.winfo_rootx(), top.winfo_rooty()
        shot = ImageGrab.grab(bbox=(x, y, x + top.winfo_width(), y + top.winfo_height()),
                              xdisplay=os.environ.get("DISPLAY"))
        if name:
            shot.save(out / name)
            print("wrote", out / name)
        return shot

    def film(name: str, seconds: float) -> None:
        frames, end = [], time.time() + seconds
        while time.time() < end:
            app.root.update()
            frames.append(grab().resize((W // 2, H // 2)).convert("P", palette=1, colors=255))
            time.sleep(0.06)
        frames[0].save(out / name, save_all=True, append_images=frames[1:], duration=90, loop=0)
        print("wrote", out / name, len(frames), "frames")

    grab("busy.png")
    working["on"] = False
    film("dusk.gif", 3.2)
    base.settle(app, 1.0)
    grab("rest.png")
    folder = base._DATA / "bots" / "status-local" / "status"
    first = sorted(folder.glob("*.json"))[0]
    row = json.loads(first.read_text(encoding="utf-8"))
    row.update(state="busy", task_title="Sort the lantern mail", updated_at=time.strftime("%Y-%m-%dT%H:%M:%SZ",
                                                                                           time.gmtime()))
    first.write_text(json.dumps(row) + "\n", encoding="utf-8")
    app.bots._scheduler._next = 0.0  # the status poll runs at most every 30 s: read the new file now
    app.bots.poll()
    base.settle(app, 2.5)
    grab("rest-bot.png")
    working["on"] = True
    film("dawn.gif", 1.6)
    app.root.destroy()


if __name__ == "__main__":
    main()
