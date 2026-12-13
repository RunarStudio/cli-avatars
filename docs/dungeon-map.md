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
| `room_gap` | `0` | Free tiles kept between a new room and every other room or corridor. 0 to 8. The placer first tries 3 (so rooms read apart), then this. |
| `allow_jog` | `true` | `false`: only straight corridors; a room whose doors do not line up finds another spot. |
| `auto_reflow` | `false` | `false`: rooms already on the map stay where they are; a new room fills a free gap. `true`: the whole map is laid again on every change. |

Every room the app places with `room_place` follows these rules (the Forja, your rooms, session, topic, sandbox and
boss rooms); today all of them are `task` level. A `rooms` block is reserved for room positions in a later step and
is not read yet.

## Placement (DUNGEON-MAP.2)

One placer (`cli_avatars/app/map_place.py`) puts every room of the vault map: the Forja first (south of the Atelier, as
before), then a room per active (`doing`) task, up to 92. Each room hangs off the Atelier's open sides or a task room
placed before it, the first with a free door point (every second tile of a side), on its shortest corridor. No room or
corridor ever overlaps another, the Atelier, or the patches kept dark for the Atelier's and the Forja's titles. When
no point fits, the room goes past the map's east edge: the map grows, nothing is dropped. The same vault gives the
same map. A task title with no free dark spot is not drawn; hovering its room shows the name.
