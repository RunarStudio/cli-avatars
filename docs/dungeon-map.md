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
boss rooms); every room but a project room is `task` level. A `rooms` block is reserved for room positions in a later step and
is not read yet.

## Placement (DUNGEON-MAP.2)

One placer (`cli_avatars/app/map_place.py`) puts every room of the vault map: the Forja first (south of the Atelier, as
before), then a room per active (`doing`) task, up to 92. Each room hangs off the Atelier's open sides or a task room
placed before it, the first with a free door point (every second tile of a side), on its shortest corridor. No room or
corridor ever overlaps another, the Atelier, or the patches kept dark for the Atelier's and the Forja's titles. When
no point fits, the room goes past the map's east edge: the map grows, nothing is dropped. The same vault gives the
same map. A task title with no free dark spot is not drawn; hovering its room shows the name.

## Projects and tasks as a tree (DUNGEON-MAP.3)

`cli_avatars/app/map_tree.py` reads the tree from the vault's own folders and one optional task key; `map_place` lays
it with the same rules as above.

- **Project**: a `1-Projects/<name>` folder with at least one active task is an XL room (18 × 12). Projects hang off
  the Atelier's open sides or the newest project before them (the main axis, a chain), with 10 free tiles tried first
  so their tasks find room; the dark past a project's front corner is kept for its title, as the Forja's. `1-Projects/general` (where `ROOM new` files a task with no project) and `2-Areas` are not projects.
- **Task size**, from its note's size: S (8 × 6) under 1 KB, M (10 × 8) under 3 KB, L (14 × 10) from 3 KB.
- **Task of a project**: hangs off its project's room.
- **Subtask**: a task note may name another task of its project as its parent, in its frontmatter:
  `parent: plan-faro` (the task's file name; `"[[plan-faro]]"` works too). Only L tasks take subtasks: a parent that
  is S or M passes the subtask to its own nearest L parent, else to the project's room. A parent that is not active,
  in another project, or in a loop is ignored the same way.
- **Loose task** (no project): today's room (10 × 8), off the Atelier or another loose room; when none has a free
  spot, off any room (the gap filler above).

A task of the tree only hangs off its parent: when no point fits, its corridor may run up to 24 tiles, then the map
grows off the parent; as a last resort it grows off the room furthest east, so nothing is dropped. A vault with no
project draws exactly as before.

Every placed room keeps the room it hangs off (`Spot.at`), and a tree room's dict names it (`"parent":
"project:<name>"` or `"task:<file name>"`); `map_place.subtree(spots, key)` lists a room and everything hanging off
it, what a later editor moves together. Project rooms use the original skin and open no chat yet: biomes are step 7,
room folders are below.

## Room = a folder for a clean agent (DUNGEON-MAP.4)

`vault/room_folder.py` gives each room one folder, so a new Claude or Grok session knows the room from it alone:

```
1-Projects/faro/
  CONTEXT.md              the project's note
  TASK.md  chat.md  tools.md  resources/     the project room's folder (the project folder itself)
  tasks/
    paint-the-lantern.md  the task's note: the board, the map and Obsidian keep reading it
    paint-the-lantern/    the task room's folder
      TASK.md             made from the note: title, status, project, goal, next, due, done-when, parent, tags, body
      chat.md             the room's thread: board events, kept notes and every Claude or Grok turn in the room
      tools.md            the room's tools and rules: a starter once, then yours
      resources/          files and references for the task
```

- **On demand.** The folder is made the first time a session starts in the room (or by `room_folder.ensure`),
  never when the vault loads: a vault of single notes reads, lists and draws exactly as before.
- **Migration.** Making the folder moves the task's old `<slug>.chat.md` in as `chat.md`; nothing else moves. The
  note stays where it is and stays the one to edit (Kanban, `task_update`, Obsidian): `TASK.md` is written again from
  it at every session start. `tools.md` and `resources/` are never rewritten. The map still sizes a task by its note,
  so a vault draws the same map before and after its folders exist.
- **A session in a room.** A task room with no folder of its own runs in its room folder. A fresh session gets the
  folder's path, `TASK.md` and `tools.md` first (capped at 4,000 characters each, redacted), then the tier's role; a
  resumed one does not. Every prompt and reply goes to the room's `chat.md`, across sessions and for both CLIs.
  Sessions are kept and counted per task as before.
- **Archive.** A task archived (done for 7 days, `ROOM close`, `UNDO`) takes its room folder to `4-Archive` with it.
- **Next.** The project room's folder is laid out the same; a project room opens no chat yet. The MCP map verbs
  (step 5) and the editor (step 6) will read rooms through `room_folder.find` and `room_folder.folder`.

