# Living Dungeon (MVP.6)

With `ui.mvp` on and a vault set, the Dungeon is never empty:

- **Base cast.** One Claude (Caine, in the Atelier) and one Cursor (the frost wanderer, in the Forja) are always
  there and wander their room, even with no CLI open. The owner's bots shown in the Dungeon join them.
- **Tasks move them.** When a Claude or Cursor session links a task (MVP.5, `<vault>/.dungeon/task_links.json`), the
  cast member walks to that task's room; the link ending sends it home. A session on several tasks stands in its
  newest one. Grok links are left to Grok's own avatars.
- **Clones.** A second parallel session of the same AI splits a clone off the base (a burst, then a glass tint:
  amber for Claude, cyan for Cursor, labelled "Claude 2"); it walks to its own task's room and is gone when its link
  ends. At most 3 clones per AI.
- **Patrols and fights.** Idle bots (not working, not waiting, no task, not called by Life) walk the corridors near
  their room. Every 18–36 s two of them meet face to face: crossed blades, strikes with slash and spark, then the
  loser falls (bones and a wisp remain) and the winner cheers. A bot that gets work in the middle of a fight leaves
  it unharmed. Linked or busy bots never fight.
- **Cemetery.** The loser lies dead 20 s (`living.RESPAWN_S`) and rises from the open grave in the Cementerio in a
  green beam, stays 5 s, then walks home.
- **Sound.** Steel clash, a thud on the fall, a crackle and chimes on the rise (`cues.py` → `brawl_cues.py`,
  synthesized; played on Windows as the other cues).

Rules are pure Python in `cli_avatars/app/living.py` (`Cast`, `Brawl`, `World`); `living_view.py` places them on
the floor through `Hall`, `living_art.py` draws the poses and effects in code, all from the existing sprites.

Cost: the cast is added in the tick's snapshot with no reads; the rules and the art run from `PlaceBook.draw_inside`,
which the minimized Dungeon skips, so minimized there are no ticks of the living world. The links file is re-read
only when its mark (mtime, size) changes.

Measured on Linux/Xvfb (60 s each after 20 s warm-up, small made-up vault, four idle bots, `ui.mvp` on), dev then
this branch: shown 9.2 % → 9.9 % CPU, minimized 0.6 % → 0.6 %.

Tests: `tests/test_living_dungeon.py` (cast with zero sessions, link → move, clone and unlink, fights only between
idle bots, respawn at 20 s on a fake clock, minimized = no ticks).
