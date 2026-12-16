# Task chat attachments (CHAT-ATTACH.4)

Fourth step of the task chat redesign: a file you drop or pick lands in the room's `resources/`, is indexed at once
and rides your next message by itself. On while either redesign flag is on (`chat.bubbles` or `chat.index`,
Settings › Chat), in a task chat that has a room folder (a vault task room, or a board card: one that is not a vault
note gets its folder with its first file, `docs/chat-card.md`). Both flags off, the chat is dev's: no button, no panel, no `@` list, no drop target.

## Getting a file in

- **Attach** (the clip beside Send) opens the file dialog.
- **The room panel**: ROOM FILES (`TASK.md`, `chat.md`, `tools.md`, `resources/`), ROOM INDEX (documents and pieces,
  `chat.index` on) and DROP FILES. Its zone is a click-to-pick everywhere. A wide chat shows it as a column right of
  the transcript; narrow (the dock), **Files** beside *Copy context* opens it over the transcript.
- **Drop from Explorer (Windows)**: a file dropped on the chat is attached. It uses `DragAcceptFiles` and
  `WM_DROPFILES` through ctypes (`cli_avatars/app/win_drop.py`), no new dependency; the window becomes a drop target
  only once attachments are on. Off Windows the zone says *Attach a file* and picks.

Each file becomes your card «saved in resources/ · size» in the chat (one line in `chat.md` or the card's channel,
`📎 attached: resources/<name> · <n> bytes`, read back as the card), and is marked **new** in the room panel.

## What is accepted (`chat_context/attach.py`)

| Check | Rule |
|-------|------|
| name | one plain file name: no `..`, no absolute or drive path, no folder, no hidden, reserved (`CON`, `NUL`…) or control-character name |
| type | text and data (`.md .txt .csv .json .yaml .toml .ini .log .rst .xml .sql .py .js .ts .html .css`), images (`.png .jpg .gif .webp .bmp`), `.pdf` |
| size | `chat.attach_max_mb` in `config.json` (1–100, default 10) |
| links | the source, `resources/` and the target name are never symlinks |
| twins | a file already in `resources/` with the same SHA-256 is reused; a same name with other content becomes `name-2.ext` |

The copy goes through a temporary file in `resources/`; a refused file leaves nothing behind and the reason is said
in the chat. Files are bytes: never opened by an app, never run.

## Indexed at once, sent next

With `chat.index` on, the new file's chunks (only its own) enter the project index right away (`Index.add`); a
binary is kept as its name, type and size. The files attached since your last send ride the next one first, ahead of
the retriever's picks, and so does any room path you name with `@`; the «using» detail shows them as
`attached / @`. Already-sent pieces of a session are still left out.

## `@` paths

`@` at the start or after a space opens a list of the room's relative paths (`TASK.md`, `chat.md`, `tools.md`,
`resources/…`): Up and Down move, Tab or Enter puts `@<path>` in the message (Enter never sends while the list is
open), Escape closes. Nothing absolute or above the room is ever listed; symlinks are left out.
