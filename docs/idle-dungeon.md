# Idle Dungeon (IDLE-DUNGEON)

With the app open and no Claude or Grok CLI working (busy, thinking or running subagents), the Dungeon rests:

- **Dark map.** Every room, corridor and floor title sinks under a screen of the floor's own dark (a `gray75`
  stipple), still readable as silhouettes; name plates stay over it. The main rooms stay lit (Atelier, Forja,
  Apothecary, park), and so does any room with a bot at work; a corridor between two lit rooms stays lit too. A lit
  room keeps its colours and a soft ember halo glows around its walls. `cli_avatars/app/rest.py` decides,
  `cli_avatars/app/night.py` draws.
- **Fades.** Dusk 2.4 s, dawn 0.7 s, a room lighting up or going out 1 s, through the stipple steps (`gray12` to
  `gray75`). A fade turned back halfway goes back from where it is.
- **Less work.** The tick runs at 8 fps instead of 20 (2 fps minimized). It goes back to full rate at once when a
  CLI starts working, during a fade, while the pointer or the wheel is on the map (3 s), during a drag, and while an
  avatar is on the desktop or crossing the door. At rest the session scanner walks the processes only when the
  sessions change (or every 30 s); a transcript is parsed again only when its size or time changed.
- **Map editor on:** no night.

The night is drawn with stippled polygons, plus one small halo picture per lit room under the floor. A translucent
picture over the whole map was tried first: Tk blends it again on every redraw (Windows too), which cost more than
it saved. Aqua draws no stipples, so on macOS the map does not darken (the slower tick still applies).

The vault board (`vault/board.py`) and note heads (`vault/store.py:head`) are kept by file mark (mtime, size): an
unchanged task note is not opened again. Before this, the shown Dungeon re-read every task note several times a
second (six views each listing the board).

Measured on Linux/Xvfb (60 s each, small vault, eight idle bots), dev then this branch: shown 20.2 % → 7.3 % CPU,
590 → 12 KB/s read, 85 → 0.5 task-note opens/s; minimized 9.4 % → 0.6 % CPU, 568 → 13 KB/s read.

Evidence: `python tools/shot_idle_dungeon.py <folder>` under Xvfb writes busy, rest and rest-with-a-working-bot
shots and the dusk and dawn GIFs. Tests: `tests/test_idle_dungeon.py` (the open app at rest in
`tests/_idle_dungeon_probe.py`), `tests/test_vault_board_cache.py`.
