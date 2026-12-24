# Tablero 3D

Local task board with a 3D floor of notes and the AI chats working on each one. It is a zero-dependency Node app: `node server.js` is enough.

The board starts with **zero tasks**. Notes live in a configurable folder (`./tasks` by default). That folder is created on demand; `*.md` files there are gitignored.

## Architecture

| Piece | Role |
|---|---|
| `server.js` | HTTP server on `127.0.0.1`. Reads task notes, optional chat metadata, serves `/api/state` |
| `index.html` | 3D scene (three.js from jsDelivr), side panel, drag and drop |
| `skins.js`, `skins.css` | The board's two looks, Pradera (meadow, default) and Synthwave: 3D scene and page colours |
| `columna.js`, `columna.css` | The side column: left or right (“Ajustes”), and for an open task its zone, priority and date in one row, one list of who works on it, and the folded note |
| `pregunta.js`, `pregunta.css`, `abiertas.js` | “Última pregunta”: the open question of an AI on top of the task, up to five answers, one box to reply and who gets it |
| `invocar.js` | “+ Invocar IA”: the only place that wakes an AI. Assigning one only writes the note |
| `franja.js`, `visor.js`, `visor.css` | “Archivos y datos relacionados”: chips for the files, PRs and tickets a note cites, and a viewer with tabs over the board to read them while you reply |
| `archivos.js`, `archivos.test.js` | Finds and reads those files, read-only and only inside the tasks folder and the folders of the task's Claude chats. Rules in `AGENTS.md`; `node --test` checks them |
| `avatares.js` | 3D avatars for the bots and for each AI at work: model, skins and gestures, built in code |
| `elenco.js`, `elenco-neon.js`, `cuerpos1.js`, `cuerpos2.js`, `neon.js`, `neon1.js`, `neon2.js`, `escultor.js`, `taller.js`, `elenco.webp` | The cast: twenty more bodies (ten of them neon) sculpted in a worker, their gestures, and which ones may appear (picked in “Ajustes”) |
| `poule.js` | The pool where bots and chats with no work wait, built in code |
| `lava.js` | The lava pit beside the pool: the bots of an AI that is not connected, and why |
| `paseo.js` | Where the avatars walk: the lanes round the board and the shortest way between two spots |
| `ajustes.js` | “Ajustes” (settings) window: updates, the connection of each AI, and a replay of what is new |
| `conexiones.js` | Tells whether Claude, Cursor and Grok are connected, why not, and the prompt that makes that AI sign its work here |
| `novedades.js` | Short tour of what is new, shown once after an update. Every visible change adds an entry |
| `actualizar.js`, `boton-actualizar.js` | “Buscar actualizaciones” fetches and counts. “Actualizar” stays grey until there is something, then fast-forwards this copy to the latest of its own branch, on click only, and restarts the server if its code changed. Local changes in the way are left untouched |
| `config.js` | Loads CLI flags, environment variables, and optional `config.json` |
| `tarea.js` | CLI for AIs to list, claim, release, or create tasks, and to leave a question with answers |
| `refs.js` | Optional ticket / PR link builder. No-op when trackers are not configured |
| `mensajes.js` | Sends a message to a running Claude chat via the Claude CLI |
| `otras-ias.js` | Read-only activity from Grok Bot and Cursor, if those apps are present |

There is no database. Each task is a Markdown file with YAML frontmatter (`type: task`).

## Quick start

```bash
cd tablero-3d
node server.js --tasks ./tasks
```

Open http://127.0.0.1:8770. On Windows you can also double-click `Abrir Tablero.cmd`.

Optional local settings:

```bash
cp config.example.json config.json
node server.js --config ./config.json --port 8770 --tasks ./tasks
```

Flags override environment variables, which override `config.json`:

| Flag | Environment | Default |
|---|---|---|
| `--tasks` | `TABLERO_TASKS_DIR` | `./tasks` |
| `--port` | `TABLERO_PORT` | `8770` |
| `--config` | `TABLERO_CONFIG` | `./config.json` if the file exists |
| | `CLAUDE_BIN` | `claude` on `PATH` |

## `config.example.json`

Copy it to `config.json` and fill only what you need. Generic placeholders:

- `owner`: display name for “my turn” (default `Me`)
- `vaultName`, `chatRegisterPath`, `defaultArea`: optional note integrations
- `trackers`: ticket prefixes and a URL template such as `https://tracker.example.com/browse/{id}`
- `prs.urlTemplate`: PR URL template such as `https://git.example.com/org/repo/pull/{n}`
- `prs.prsFile`: optional local JSON list of open PRs (`PROJ-42`, `#123`)

Each ticket uses the template of its own tracker, and a PR address from another repository keeps its own link. A reference with no web address is shown without a link.

If `trackers` and `prs` are omitted, `refs.js` returns no links and only files can be pinned.

## `tarea.js`

```bash
node tarea.js lista --tasks ./tasks
node tarea.js nueva Claude "Write the README" --next "Draft the security section"
node tarea.js empezar Claude "Write the README"
node tarea.js soltar Claude "Write the README" --status done
node tarea.js preguntar Claude "Write the README" "Which license?" --recomendada "MIT" --otras "Apache 2.0 | None yet"
```

`lista` with an empty folder exits 0.

## Local security model

- The server binds only to `127.0.0.1`.
- Requests must send a matching `Host` (`localhost` or `127.0.0.1` plus the port). Writes also require a matching `Origin` and `Content-Type: application/json`.
- Responses set `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`.
- Note writes are atomic and use optimistic locking (`expect`). A stale write gets HTTP 409.
- Files are read by task and item, never by a path from the browser: text and images only, with a size cap, inside the tasks folder or the folders of the task's Claude chats (links resolved), never hidden files, keys or credentials. They are shown as text, never run.
- Note, file and chat text is escaped before it is rendered.
- The process never stores passwords or tokens. Chat folders of other apps are read only.

This folder is meant as a public, generic base. Keep personal `config.json`, task notes, and `prs.json` out of git.
