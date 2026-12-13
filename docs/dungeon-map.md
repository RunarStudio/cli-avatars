# Dungeon map file (DUNGEON-MAP.1)

`.dungeon/map.json` in the vault holds the map's layout in one file a person or an AI can edit. It is read when the vault
loads (`cli_avatars/app/map_file.py`). No file: the map draws exactly as before. A missing or bad key keeps its
default (one log line for the file); a broken file never stops the map from loading.

```json
{
  "schema_version": 1,
  "corridors": {
    "width": 3,
    "min_len": 3,
    "max_len": {"project": 12, "task": 12},
    "room_gap": 0,
    "allow_jog": true,
    "auto_reflow": false
  }
}
```

| Key | Default | What |
|-----|---------|------|
| `width` | `3` | Tiles across a corridor: a wall and the floor. 3 to 9. |
| `min_len` | `3` | Shortest corridor and shortest straight run, in tiles. 3 to 24. |
| `max_len` | `12` per level | Longest corridor: `{"project": n, "task": n}`, or one number for both. `min_len` to 24. |
| `room_gap` | `0` | Free tiles kept between a new room and every other room or corridor. 0 to 8. |
| `allow_jog` | `true` | `false`: only straight corridors; a room whose doors do not line up finds another spot. |
| `auto_reflow` | `false` | Read and kept; used by the anti-overlap placement (next step). |

Every room the app places with `room_place` follows these rules (the Forja, your rooms, session, topic, sandbox and
boss rooms); today all of them are `task` level. A `rooms` block is reserved for room positions in a later step and
is not read yet.
