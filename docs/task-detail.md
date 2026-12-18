# Task detail panel and Wake buttons (MVP increment 4)

With `ui.mvp` on, a click on a task room in the Dungeon, or on its row in the tasks column, opens its detail panel over
the map, in the same window (a placed frame: no new window, no `-topmost`, no grab). ✕ or Esc closes it and saves.
The panel widens with the fonts (125–150 % DPI) up to the map's width and scrolls when its content is taller than the
window, so nothing is cut (`scroll_fit`).

## What it shows

| Part | What it does | Where it is stored |
|------|--------------|--------------------|
| Wake buttons | A compact row: Claude · Wake, Cursor · Wake, Grok · Dispatch (see below); the caption names the one under the pointer | — |
| Datos (first tab) | The task's data: paste or type text, a link or a table; add files; open, rename, edit, delete | `<task>/resources/` |
| Notas | The task note's body (the frontmatter is kept as it was) | the note itself |
| Nueva nota relacionada | Creates `<task>/<title>.md` and links it under `## Notas relacionadas` | the task's room folder |
| Checklist | Add, tick and untick items | `- [ ]` / `- [x]` lines under `## Checklist de cierre` in the note |
| Intercambio | Dated «puntos» (yours) and «novedades» (the AI's) entries; Adjuntar… copies a file | `<task>/exchange.md`, files in `<task>/resources/` |

`<task>/` is the room folder beside the note (`tasks/pulir-lente.md` → `tasks/pulir-lente/`). The vault reader lists
none of its files as a task. Attachments follow the chat rules (`chat_context/attach.py`): a plain file name, an
allowed type, at most `chat.attach_max_mb` (default 10 MB).

## Datos

| Added | How | Stored as |
|-------|-----|-----------|
| Text | Pegar (Ctrl+V outside a text field) or the box + Añadir | `<first words>.md` |
| Link | A pasted or typed `http(s)://` address alone | `<host>-<page>.link.md`: `# title`, then the URL |
| Table | Cells copied from Excel or Sheets (tab-separated), or CSV/semicolon text with one column count | `.csv`, shown and edited as a grid (40 rows × 12 columns; a bigger one is read-only here) |
| Image | Pegar with an image on the clipboard (a spreadsheet copy stays a table) | `imagen-<date>.png` |
| File | Archivo…, a drop from Explorer (Windows) or files copied in Explorer and pasted | its own name |

Every item goes through the attachment rules above (plain name, allowed type, `chat.attach_max_mb`; the same bytes
twice are one file). A click on an item shows it under the list: text and links edit in place (Guardar, or saved
when you pick another item or close the panel), a table as a grid, an image as a picture. Renombrar keeps the type;
Borrar asks for a second click; Abrir opens a link in the browser and images, PDF, CSV and text with their app
(never a script or a page). The items are plain files in `resources/`, so a Wake's `handover.md`, the vault reader
and the MCP room tools list them.

## Saving

- Autosave every `ui.autosave_min` minutes (default 5), on close, and before any Wake.
- Writes are atomic and checked against the file as it was read. When the note changed on disk (Obsidian, a sync)
  and you have no unsaved edit, the panel reloads it. With an unsaved edit it writes nothing and offers Reload (take
  the file) or Overwrite (keep yours).

## Wake

| Click | Claude, Cursor | Grok |
|-------|----------------|------|
| Click | Save, then resume the task's session if one was woken less than `ui.wake_resume_min` minutes ago (default 40); otherwise a new session with a handover and the mitosis | Dispatch: a new session with a handover |
| Shift+click | Always a new session with a handover and the mitosis | Same as a click |

A new session gets `handover.md` in the room folder (the note, its checklist, the last exchange entries, the
resources) and opens the CLI in its own terminal in that folder with one fixed line: read `handover.md`. Claude
starts with `--session-id <id>` and resumes with `--resume <id>`; Cursor resumes its latest chat (`resume`); Grok
starts with `-s <id>`. A session still open in its window is not started twice. A missing CLI is a notice in the
panel.

Session ↔ task links (MVP.5) are kept in `<vault>/.dungeon/task_links.json`, shared with the MCP task verbs
(`docs/mcp.md`): a start, a resume and a click on an open session record the session and when it was last active,
so after closing and reopening the app a click within `ui.wake_resume_min` still resumes the same chat. The panel
says what each linked session is: open, resumable (and how long ago) or stale (Wake opens a new one). A new
session's `handover.md` names its session id for the MCP verbs.

## Code

`vault/task_note.py` and `vault/exchange.py` (files), `cli_avatars/app/task_detail.py` (autosave draft),
`vault/task_data.py` (the Datos items), `cli_avatars/app/wake_wire.py` (what a click does), `cli_avatars/app/wake_mitosis.py` and `wake_cues.py` (animation and
sound), `cli_avatars/app/detail_panel.py`, `data_pane.py` and `wake_row.py` (Tk), `chat_window.open_console` → `cli_runner.open_console` (the only launch).
Tests: `tests/test_task_detail.py`, `tests/test_task_data.py`, `tests/test_wake_wire.py`, `tests/test_detail_panel.py` (Tk, as a child probe).
