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
boss rooms); every room but a project room is `task` level. The `rooms` block holds the positions and sizes set by hand
(DUNGEON-MAP.5, below).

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
it, what a later editor moves together. Project rooms use the original skin and open no chat yet: biomes and room folders
are below.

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

## Rearranged by an AI (DUNGEON-MAP.5)

The file's `rooms` block keeps what was set by hand, by room id (`project:<name>`, `task:<slug>`): a position `at`
(the room's top-left tile, `[u, v]`, the Atelier at `[0, 0]`) and/or a `size`. A room in it stands there, joined to
the room it hangs off by the shortest free corridor (up to 24 tiles); every other room is placed as above and keeps
off it. An entry that no longer fits is placed as any room. No entry: the map draws exactly as before.

```json
{"schema_version": 1, "rooms": {"project:faro": {"at": [40, 0]}, "task:paint-the-lantern": {"size": "L"}}}
```

Five MCP verbs (`cli_avatars_mcp/map_tools.py`, logic in `cli_avatars/app/map_edit.py`) read and write it. Each write
is checked whole (known id, its kind's sizes, u and v within ±400, no room or corridor overlapped, a corridor that
reaches it) and written once, atomically; a refusal says why and writes nothing. The Atelier and the Forja stay put.

| Verb | What | Example |
|------|------|---------|
| `map_read` | Every room: `id`, `kind`, `title`, `size`, `tiles`, `position`, `parent`, `doors` (`to`, `at`), `hall` (its corridor), `pinned`; the corridor rules; the bounds. | `map_read()` |
| `room_move` | One room to a position; a project takes its tasks, a task its subtasks (each moves by the same step). | `room_move("project:faro", [40, 0])` |
| `room_resize` | A task to S, M or L (only L takes subtasks); a project stays XL. | `room_resize("task:paint-the-lantern", "L")` |
| `map_reorganize` | `clear` drops every hand setting (the placer's map); `moves` applies a list, all or nothing. | `map_reorganize(moves=[{"id": "task:oil-the-gate", "position": [30, 22]}, {"id": "task:sweep", "size": "S"}])` |
| `rooms_reload` | The open app reads the file and the tasks again and lays its map from them now. | `rooms_reload()` |

**Live reload.** The open app stats the file at its vault poll (every 2 s); when the content changes (a verb or a hand
edit) it lays the whole map again from the file, as `map_read` shows it. The same content, even saved again, keeps
the map as it is: no redraw. Each applied write also sends `rooms_reload`, so the change shows at once.

## Drag rooms by hand (DUNGEON-MAP.6)

The map editor (`cli_avatars/app/map_editor.py`, on the floor `map_editor_view.py`) moves rooms with the mouse and
writes through the same checks as the MCP verbs: each drop is checked whole and written once, atomically, to the
`rooms` block above.

- **On and off.** ⋯ → **Map editor**, or the cross button left of the map control (bottom right). Esc, the button
  or ⋯ again leaves. Off, the map behaves as before: a click opens a room's chat, a drag pans.
- **Drag.** Press on a project or task room and drag. A **project** takes its tasks (and their subtasks) by the same
  step; the next project on the main axis stays and is laid again off it. A **task** goes alone: its project and its
  subtasks stay, and its corridor follows it, so a task can be taken away from the others ("desprender") and stays
  linked. A gold ghost shows where it lands; red where it would overlap a room or corridor, leave the bounds, or
  find no corridor of at most 24 tiles (checked whole when the pointer rests). A red drop is refused: the room stays,
  the reason shows by the button, nothing is written. A good drop writes `at` and the map lays itself again: the
  corridors are only the links between rooms, routed again around the new spot.
- **Reset and undo.** Right-click a room: **Back to auto place** (its `at` goes; a project's tasks go with it), **Undo
  last change**, **Reset layout** (every hand position and size goes, as `map_reorganize(clear=True)`), **Leave the
  editor**. The undo and reset buttons sit by the cross while the editor is on. Undo steps back through the last 20
  changes of the session, each written through the same checks.
- **Corridor props.** Each corridor of the vault map names the room it leads to (`link`) and carries up to three
  dungeon-kit objects (barrels, crates, skulls, a brazier, a chest), placed by a random seeded with that room's id:
  the same map draws them in the same tiles, and moving one room leaves the others' props where they were. They
  never sit on a tile an avatar walks between two doors or next to a door.

## Project biomes (DUNGEON-MAP.7)

A project can give its room a biome, so it reads as its own place at a glance. Name it in the project's own note,
`1-Projects/<name>/CONTEXT.md`:

```
---
type: project
biome: cementerio
---
```

- **One biome so far: `cementerio`** (a graveyard). No key, or a name the app does not know: the room is drawn exactly
  as before. The open map follows the note: add, change or remove the key and the room changes at the next poll (2 s).
- **The original skin stays.** The kit's floor, walls and doors are untouched; the biome is painted over them
  (`cli_avatars/app/grave_art.py`): mossy earth where the slabs were, the slabs still showing on the paths worn between
  the room's doors, moonlight, and pieces drawn in code (`grave_px.py`): headstones with their mounds, an open grave,
  a dead tree, iron lanterns, a crooked fence along the front edges, the crypt's door in the back wall, a mourning
  angel, candles.
- **Alive.** Low fog drifts over the ground, the lanterns and candles flicker, wisps wander among the graves, a light
  moves behind the crypt's grille and a crow looks about (6 frames a second, an 8 s loop; nothing is drawn between
  steps or while the Dungeon is minimized). With the pointer over the room: a night wind, and now and then a far owl;
  the cues switch in Settings mutes them.
- **Laid by rule** (`biome.py`): pieces never stand on a tile under an avatar's feet between two of the room's doors,
  nor next to a door; the same map draws the same graveyard, and two graveyards differ. The room keeps its place,
  size, doors, title and editor drag; idle objects stay out of a biome room.
