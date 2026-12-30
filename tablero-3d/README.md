# Tablero 3D

Local task board with a 3D floor of notes and the AI chats working on each one. It is a zero-dependency Node app: `node server.js` is enough.

The board starts with **zero tasks**. Notes live in a configurable folder (`./tasks` by default). That folder is created on demand; `*.md` files there are gitignored.

## Architecture

| Piece | Role |
|---|---|
| `server.js` | HTTP server on `127.0.0.1`. Reads task notes, optional chat metadata, serves `/api/state` |
| `index.html` | 3D scene (three.js from jsDelivr), side panel, drag and drop |
| `skins.js`, `skins.css`, `mazmorra.js`, `mimic.js`, `forja.js`, `cyberpunk.js`, `koi.js`, `ciber.js`, `playa.js`, `castillo.js`, `orilla.js` | The board's five looks, Pradera (meadow, default), Synthwave, Mazmorra (dungeon, with its Mimic), Cyberpunk (a wet rooftop at night, with its hologram koi) and Playa (a beach, with its sand castle): 3D scene and page colours |
| `columna.js`, `columna.css` | The side column: left or right (“Ajustes”), as wide as half the screen (drag its edge), and for an open task its zone, priority and date in one row, one list of who works on it, and the folded note |
| `ficha.js`, `ficha.css` | The clean task card: list excerpt, files and AI times; read-only Summary, Edit, History tab and the bottom composer |
| `pregunta.js`, `pregunta.css`, `abiertas.js` | “Última pregunta”: the open question of an AI on top of the task, up to five answers, one box to reply and who gets it |
| `preguntas.js`, `bandeja.js`, `bandeja.css` | “Por responder”: every open question in one list, the one that has waited longest first, each with its answers and its box |
| `turno.js`, `marca-turno.js`, `turno.css`, `turno.test.js` | “Te toca a ti”: what waits for you, your turn or a question, as one tag on the box, in the panel, the list, the minimap and the phone button |
| `entregas.js`, `por-entregar.js`, `por-entregar.css`, `entregas.test.js` | Answers from the phone to an AI that only opens on the PC. They wait in the note until the AI picks them up or you open them on the PC with one click, whichever comes first, and only once |
| `VERSION`, `CHANGELOG.md` | The version you have, also shown in “Ajustes”, and what each one brings |
| `avisos.js` | The number in the tab title and, if you turn it on in “Ajustes”, a silent notification when a question arrives and you are not looking. The board has to stay open; phones only get a line when you come back |
| `casillas.js` | The count of ticked boxes of a note (`3/5`) on its task box |
| `pasos.js`, `pasos.css`, `pasos.test.js` | Tap the `3/5` on a box, or on its card in the phone list, and tick its steps right there. Saved in the note, with Undo |
| `elegida.js`, `elegida.test.js` | The box picked with the keyboard: arrows go to the one beside it, Enter opens it |
| `enlace-filtro.js`, `enlace-filtro.test.js` | “Copiar enlace”: a link that opens the board with the same filters and search |
| `primera.js`, `ritmo.js`, `calidad.js`, `ahorro.js`, `rendimiento.js`, with their `.test.js` | Light on the machine: a plain list if the board takes over a second to open, how often it draws, quality that steps down when it stutters, the battery saver, and “Rendimiento” in “Ajustes” with the numbers |
| `prueba-500.js`, `coste.test.js` | `node prueba-500.js` tries the board with 500 made-up tasks in a temporary folder and exits with 1 if it got slower or heavier. It is apart from `node --test`, which only counts files and bytes |
| `contraste.js`, `contraste.css` | High contrast over any look, from “Ajustes”. Follows the system until you choose |
| `letra.js`, `letra.css` | Three text sizes for the side column and, on a phone, for the open task |
| `pagina.js`, `version-nueva.js`, `pagina.test.js` | A strip that says this tab is older than the files the board now serves. It never reloads by itself |
| `salud.js`, `salud-ajustes.js`, `salud.test.js` | “Salud del tablero” in “Ajustes”: version, last restart, and a button that checks that `tarea.js` answers |
| `invocar.js` | “+ Invocar IA”: the only place that wakes an AI. Assigning one only writes the note |
| `varias.js`, `varias.css`, `relevos.js`, `varias.test.js` | Calls several AIs in one go: reachable Claude chats at once, each other app with its own click, and shows how each one went; offers every new chat for linking |
| `firmas.js`, `firma.js`, `firma.css` | Who holds each task: since when, a warning before the 4 h run out, and the history of every claim |
| `actividad.js`, `lecturas.js` | When each AI last did something and last read the list. Readings are kept in `lecturas.json`, next to `config.json` |
| `errores.js`, `errores.test.js` | The board's own errors, kept without messages, titles, paths or keys, and the report you can hand to a bot from “Ajustes” |
| `permisos.js`, `crean.js`, `permisos.test.js` | One switch per AI in Settings for creating tasks with `tarea.js nueva`. Kept in `permisos.json`, next to `config.json`. It is a house rule, not a lock: an AI with access to the folder could still write a file |
| `resumen.js`, `dia.js`, `dia.css`, `resumen.test.js` | "Resumen del día": what was closed, created, worked on, answered and still open on any day, built from the notes by code, with no AI. Copies as plain text |
| `comparar.js`, `comparar.css`, `comparar.test.js` | "Comparar con…": two tasks side by side, fields and text, with the differences marked. Read-only |
| `voz.js`, `voz.css`, `voz.test.js` | Voice notes from the phone: up to 2 minutes, listen before saving, saved in `adjuntos/` and linked from the note. An AI cannot hear them |
| `notas.js`, `notas.css` | Extra notes of a task: “Nota nueva” makes a `.md` in `adjuntos/`, linked from the task's note, and it can be edited again on the board. Not a new task |
| `fotos.js`, `fotos.css`, `adjuntos.js` | Photos in a task: paste, drop or the “Foto” button. They are made smaller in the browser, saved in `adjuntos/` inside the tasks folder (gitignored) and linked from the note |
| `franja.js`, `visor.js`, `visor.css` | “Archivos y datos relacionados”: chips for the files, PRs and tickets a note cites, and a viewer with tabs over the board to read them while you reply |
| `filtros.js`, `filtros.css` | Filters that add up, the search, and the line that says how many tasks are left and clears it all |
| `archivos.js`, `archivos.test.js` | Finds and reads those files, read-only and only inside the tasks folder and the folders of the task's Claude chats. Rules in `AGENTS.md`; `node --test` checks them |
| `avatares.js` | 3D avatars for the bots and for each AI at work: model, skins and gestures, built in code |
| `elenco.js`, `elenco-neon.js`, `elenco-clasicos.js`, `cuerpos1.js`, `cuerpos2.js`, `neon.js`, `neon1.js`, `neon2.js`, `clasicos.js`, `clasicos1.js`, `clasicos2.js`, `escultor.js`, `taller.js`, `elenco.webp` | The cast: twenty-nine more bodies (ten of them neon, nine from the old 2D sprites) sculpted in a worker, their gestures, and which ones may appear (picked in “Ajustes”) |
| `movimiento.js`, `camara.js`, `viaje.js`, `fundido.js`, `brillo.js`, `cambios.js`, `estela.js`, `aro.js`, `signo.js`, `pisos.js`, with their `.test.js` | How the board moves: three levels in “Ajustes” (full, soft, still), the camera, a box that changes zone, the glow of who stops, handovers, the trail and ring of who arrives, a new question and a new context floor |
| `presencia.js`, `trabajan.js`, `tocada.js`, `pila.js`, `ultimas.js`, `calma.js`, `leyenda.js`, `hud.css`, with their `.test.js` | At a glance: how many bots work in each zone, card and task, the ring on the box you just touched, your last five actions with “Deshacer” (undo), “Modo calma” (calm mode, in “Ajustes”) and the three states of an avatar |
| `tactil.js`, `tactil.css`, `tactil.test.js` | Touch feedback: the box dips on press, a hover outline, drag shadow and destination label, a bounce on drop, a check on save, priority glide, a marked answer, the avatar turning when you call an AI, and the box lighting up on undo |
| `puente.js` | The orange and purple light of a Grok that is running a Claude (`tarea.js empezar Grok "…" --puente Claude`) |
| `poule.js` | The pool where bots and chats with no work wait, built in code |
| `lava.js` | The lava pit beside the pool: the bots of an AI that is not connected, and why |
| `picar.js` | A click on empty ground digs it: the pick, the debris of each look and the hole that closes by itself |
| `hora.js` | Day and night: the light follows this device's clock, or stays on day or night (picked in “Ajustes”) |
| `sonido.js` | The sounds, made in code with no audio files: the pick on grass, earth, stone or water, and a short tune when you close a task, with their own set for each look. On at low volume; a speaker button in the header and the M key mute it, and “Ajustes” has three profiles: silent, soft and arcade |
| `microsonidos.js` | The very short sounds for what you do: open, drop, save, undo, a new question, “it could not be done” and calling an AI. One action, one sound |
| `paseo.js` | Where the avatars walk: the lanes round the board and the shortest way between two spots |
| `vestidor.js` | Pick the avatar of each AI, and the Shuffle button that changes them all at once |
| `ajustes.js` | “Ajustes” (settings) window: updates, the connection of each AI, and a replay of what is new |
| `conexiones.js` | Tells whether Claude, Cursor and Grok are connected, why not, and the prompt that makes that AI sign its work here |
| `novedades.js` | Short tour of what is new, shown once after an update. Every visible change adds an entry |
| `actualizar.js`, `boton-actualizar.js` | “Buscar actualizaciones” fetches and counts. “Actualizar” stays grey until there is something, then fast-forwards this copy to the latest of its own branch, on click only, and restarts the server if its code changed. Local changes in the way are left untouched |
| `arranca.js` | Starts the server and, if a new version never answers, checks out the previous commit without moving the branch or dropping unpushed commits. A version that already started well is not killed for being slow. If you rolled back to a version whose page has no way forward, the branch is still on the new commit: `git switch` that branch, or `node arranca.js --adelante` if that file is still there |
| `gestos.js`, `plena.js`, `alta.js`, with their `.css` and tests | On a phone: swipe a card to park it, open one column full screen, and the short “Nueva tarea” |
| `movil.js`, `movil.css`, `ligero.js` | The board on a phone: touch gestures, on-screen keyboard, layout, and compressed answers |
| `manifest.webmanifest`, `icono-*.png`, `app.test.js` | The board as an app on the home screen: name, colours and icon |
| `acceso.js`, `acceso.test.js` | Which addresses may talk to the server: this PC, plus one private https origin if you set it |
| `config.js` | Loads CLI flags, environment variables, and optional `config.json` |
| `lanzador.js`, `windows/` | Windows launcher sources: `Tablero3D.exe` starts `server.js`, tray, optional start with Windows |
| `ident.js`, `ordenes.js`, `ident.test.js`, `ordenes.test.js`, `tarea-json.test.js` | For your AIs: a fixed `id` per task, so an order survives a rename, and several orders at once |
| `tarea.js` | CLI for AIs to list, claim, release, or create tasks, to leave a question with answers, and to pick up what you answered from the phone |
| `organiza.js`, `organizar.js`, `organizar.css`, `distintivos.js`, `subtareas.js`, `recordar.js`, with tests | What you put on a task to tell it apart at a glance: the marks on its box and its card, and their buttons. Also subtasks, and reminders: a task that comes back at an hour, told only while the board is open |
| `privada.js`, `nota-privada.js`, `privada.test.js` | Your private note on a task, kept outside the tasks folder; the tests check that it comes out nowhere else |
| `dependencias.js`, `espera.js`, `espera.css`, `hilos.js`, `dependencias.test.js` | "Waits for": which tasks a task depends on, kept in its note as `[[links]]`; refuses circles, marks the box, and draws threads from the open task |
| `nombres.js`, `nombres.test.js` | Renames a task, keeps finding it by its old names, and duplicates tasks; `node --test` checks that nothing is lost |
| `refs.js` | Optional ticket / PR link builder. No-op when trackers are not configured |
| `mensajes.js` | Sends a message to a running Claude chat via the Claude CLI |
| `otras-ias.js` | Read-only activity from Grok Bot and Cursor, if those apps are present |

There is no database. Each task is a Markdown file with YAML frontmatter (`type: task`).

## Claude usage per card

`consumo.js` (with `consumo-ui.js` and `consumo.test.js`) adds up the tokens of the Claude Code sessions you link to a card, subagents included, each message counted once. The card shows the figure and the **Consumo** button lists cards from most to least. Tokens only: no quota percentages.

```bash
node consumo.js asociar <session_id> "<exact card title>" [--desde 2030-01-01T10:00] [--hasta 2030-01-01T12:00]
node consumo.js lista
```

- A session that serves several cards gets one entry per time range. Where ranges overlap, the one that started later wins.
- Repeating a command with the same session, title and `--desde` replaces that range (use it to add `--hasta`). To remove one, edit the file.
- The registry is local: `~/.claude/consumo-tarjetas.json`, or `consumoFile` in `config.json`, or `TABLERO_CONSUMO_FILE`. Keep it outside the repository.

## Quick start

```bash
cd tablero-3d
node server.js --tasks ./tasks
```

Open http://127.0.0.1:8770. On Windows you can also double-click `Abrir Tablero.cmd`.

### Windows: executable, tray and start with Windows

The board stays the same Node app. `Tablero3D.exe` is a small launcher: it runs `node server.js` from this folder, so a `git pull` or “Actualizar” still updates the files. The `.exe` is not in git.

On a stock Windows PC (the .NET Framework compiler that ships with Windows):

```bat
windows\instalar.cmd
```

That builds `Tablero3D.exe` with the board icon, turns on **Iniciar con Windows** for this user (no admin) and adds **Tablero 3D** to the Start menu. To undo those two shortcuts, without deleting the `.exe`:

```bat
windows\desinstalar.cmd
```

To build only: `windows\build.cmd`.

Double-click `Tablero3D.exe`: no console window, the server starts, the board opens in the browser. A second launch only opens the board. If a board is already listening on the port in `config.json`, the launcher attaches to it. The tray menu is **Abrir tablero**, **Reiniciar**, **Iniciar con Windows**, **Salir**. **Salir** stops the server this launcher started. When Windows starts it, it runs in silence and does not open the browser. Port and `tasksDir` come from `config.json`, including a notes folder outside this directory. If the server crashes, it retries a few times and writes `tablero-lanzador.log` (gitignored).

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
| `--origin` | `TABLERO_ORIGIN` | none: only this PC |
| `--solo-lectura` | | off: the board can be edited |
| | `CLAUDE_BIN` | `claude` on `PATH` |

## Keyboard

| Key | What it does |
|---|---|
| `Enter` | Picks a box; again, opens it |
| Arrows | Go to the box beside it. With none picked, they move the board |
| `Shift` + arrows | Always move the board |
| `Esc` | Closes the task and goes back to its box; again, lets go of it |
| `+` `-` `0` | Zoom in, zoom out, whole board |
| `N` `P` `B` `M` `F` `/` | New task, next question, next busy bot, sound, presentation (only the board; `Esc` to leave), search |
| `Ctrl+Z` | Undo |

## `config.example.json`

Copy it to `config.json` and fill only what you need. Generic placeholders:

- `owner`: display name for “my turn” (default `Me`)
- `origin`: the one https address, besides this PC, that may open the board. See “From your phone”
- `vaultName`, `chatRegisterPath`, `defaultArea`: optional note integrations
- `coordinator`: name of the Grok bot that hands out tasks, if it is not called `Grok Bot` or `Grok`
- `goblinBots`: names of the Grok bots that wear the green goblin, a figure of their own. Empty: none does
- `claudeFolder`: the folder a new Claude chat opens in, such as your project's. Empty: the board's own folder. If it does not exist, the server console says so and the board's folder is used
- `respaldoDir`: where to keep the automatic copies. See “Your notes, safe”
- `soloLectura`: `true` opens the board read-only for everyone. See “Your notes, safe”
- `trackers`: ticket prefixes and a URL template such as `https://tracker.example.com/browse/{id}`
- `prs.urlTemplate`: PR URL template such as `https://git.example.com/org/repo/pull/{n}`
- `prs.prsFile`: optional local JSON list of open PRs (`PROJ-42`, `#123`)

Each ticket uses the template of its own tracker, and a PR address from another repository keeps its own link. A reference with no web address is shown without a link.

If `trackers` and `prs` are omitted, `refs.js` returns no links and only files can be pinned.

## From your phone (Tailscale, private)

The server keeps listening on `127.0.0.1`. [`tailscale serve`](https://tailscale.com/kb/1242/tailscale-serve) runs on the same PC and brings the board to your own tailnet, over https.

1. Install Tailscale on the PC and on the phone, with the same account. In the admin console, on the DNS page, turn on **MagicDNS** and **HTTPS Certificates** ([docs](https://tailscale.com/kb/1153/enabling-https)). The certificate writes the name of your machine and of your tailnet in a public log that anyone can read: rename the machine first if its name says too much.
2. On the PC (on Windows, in an Administrator console; on Linux, with `sudo`): `tailscale serve --bg 8770`. It prints the address, and `tailscale serve status` shows it again.
3. Put that address in `config.json`, as it is, and restart the board: `"origin": "https://<host>.ts.net"`. Only that exact address is let in; `http`, wildcards and paths are refused at start.
4. Open the address on the phone, with Tailscale connected. The PC has to be on and the board running.
5. Optional, to open it full screen from its own icon:
   - **iPhone or iPad**: in Safari, Share, then “Add to Home Screen”.
   - **Android**: in Chrome, the ⋮ menu, then “Add to Home screen” or “Install app”.

**Answering from the phone.** A Claude with a running chat gets your message at once. Cursor, Grok and new chats can only be opened on the PC, so the answer waits in the task and its question closes. The AI picks it up when it comes back to the task (`tarea.js respuestas`), or you open it on the PC from “Respuestas desde el móvil” with one click. The phone shows which of the two happened, and when.

**With one thumb.** The bar at the bottom has one tab per column and “+” for a new task. Tap the active tab again to see that column full screen, and pull down to close it. In “Lista”, swipe a card left to park it or right to bring it back to “Me toca”; “Deshacer” appears at once. “TÚ”, at the top, goes to the next task waiting for you.

**Voice notes.** “Voz”, in an open task, records up to 2 minutes and 5 MB. You listen to it before saving, and it plays on the PC too. The phone asks for the microphone the first time, and it only works over the https address. Nothing transcribes it: an AI cannot hear it.

The installed app has no browser bar; to reload it, use “Recargar el tablero” in “Ajustes”. On an iPhone it may start with its own saved settings (skin, avatars, box positions), apart from Safari's. After a first visit over the https address, the phone keeps the last copy of the tasks on the device, marked offline with its age. Private notes and keys are not stored. Changes made offline wait in a queue and go out in order when the PC answers again; if the note changed on the PC, the board says so and does not overwrite it. “Ajustes” can delete the copy and the queue. A 502 from the private proxy counts as the PC being off.

To switch it off: `tailscale serve --https=443 off`, and empty `origin`. `--bg` survives a restart of the PC until you do.

- **Whoever can reach this PC in your tailnet can open the board, read its notes and files, and write to your AIs.** There is no login: share the machine with nobody, or limit it with Tailscale's access rules.
- **Never use `tailscale funnel`**: it puts the board on the open internet. The server refuses requests that come through it.

## `tarea.js`

```bash
node tarea.js lista Claude --tasks ./tasks
node tarea.js nueva Claude "Write the README" --next "Draft the security section"
node tarea.js empezar Claude "Write the README"
node tarea.js soltar Claude "Write the README" --status done
node tarea.js preguntar Claude "Write the README" "Which license?" --recomendada "MIT" --otras "Apache 2.0 | None yet"
node tarea.js respuestas Claude
node tarea.js nueva Claude "Run" --permanente --repite times_per_week --times-per-week 3
node tarea.js hecha Claude "Run" --nota "5 km"
```

Any order takes `--json` to answer with data, and `id:xxxx` (the `id` in the task's note) instead of the title, so renaming a task breaks nothing. `node tarea.js ordenes Claude changes.json` runs up to 50 orders at once, or none if one is wrong. None of this sends anything.

`lista` with an empty folder exits 0. The name is optional: with it, the board shows when that AI last read the list.

## Your notes, safe

**All of them in a ZIP**: “Descargar todas las notas”, in “Ajustes”. It holds every `.md` at the top of the tasks folder exactly as it is on disk, archived and broken ones too, and the extra notes, photos and voice notes in `adjuntos/`. It works from the phone.

**Private GitHub copy**: off unless `config.json` on this PC has both `copiaGitRepo` and `copiaGitRama`. The repo must be a private GitHub repository you own, `https://github.com/OWNER/REPO.git` or `git@github.com:OWNER/REPO.git`. The branch must not be the default branch, and must be empty or already created by this copy. The board keeps its own folder for this copy, outside the tasks folder and outside any other Git working tree. It fetches only the backup branch, never the rest of the destination repo, and never touches another checkout of that repo. It tries once a day, pushes fast-forward only, skips the push when nothing changed, and stores the notes as plain files. It will not upload an empty folder, and it stops if most notes disappear at once. Before every push it checks that the repo is private and refuses if it cannot confirm that. It uses the Git credentials already on this PC, with no prompts and no stored tokens. The copy has the same content as the automatic copies: the `.md` notes, including archived and broken ones, and the `.md` files in `adjuntos/`. **Private notes and photos are not included.** “Ajustes” shows the last upload and any error, without secrets. To restore, clone that branch and copy the `.md` files into the tasks folder, with the board closed.

**Automatic copies**: when the board starts, and then once an hour if any note changed, the server writes a ZIP of the notes in the tasks folder. **Photos are not in these copies**: dozens of copies full of them would fill the disk. It keeps the last 24 and, for the last 14 days with copies, the one of each day with the most notes. An empty, missing or unreadable tasks folder never pushes out a good copy. “Ajustes” shows the last one, how many there are, their size and where they are, and says so if a copy could not be made.

They live in `.respaldo/<tasks folder>-<id>/copias/`, beside your config file, outside the tasks folder and out of git. Set `respaldoDir` to put them elsewhere, best **on another disk or a synced folder**: by default they are on the same PC as the notes. If you move or rename the tasks folder it starts a new `<id>`; the old one stays, and its `carpeta.txt` says whose it was.

**Earlier versions of a note**: “Versiones”, beside “Editar” in the task's “Nota”. Every change to its text, next step, priority, due date or labels keeps how the note was, with the date and who left it that way when the board knows. You see what would change before going back, and going back can be undone. It brings back only those fields: never old signatures, AIs, chats, questions, state or name. Up to 30 per note, in `versiones/<note>.md/`; small changes in a row are kept as one, and the text of the note is the last thing to be dropped. A change made outside the board (Obsidian, an editor) is kept the next time the board writes that note. If you rename the file outside the board, its history stays under the old name.

**Private note**: “Nota privada”, folded in each task, is only for you. It is not in the task's note, the search, “Copiar índice”, “Comparar”, a message to an AI, the output of `tarea.js`, the ZIP or the automatic copies. It follows the task when you rename it on the board, to the trash and back; a duplicate starts without it. **It is not a safe**: it is a plain text file in `privadas/`, beside the copies, and an AI with access to your whole disk, or to the board's address on this PC, could still open it. Do not keep passwords there. As no ZIP or copy holds it, back up that folder yourself if it matters.

**Trash**: “Eliminar tarea”, at the end of each task, takes the note out of the tasks folder at once, with its versions, and can be undone. It asks first only if an AI is on it or it has an open question; no AI is told. “Papelera”, in “Ajustes”, puts a task back exactly as it was (as “Name (2)” if that name is taken), deletes one for ever or empties it. Nothing leaves the trash on its own. `tarea.js` cannot delete, and tells an AI when the task it asks for is in the trash. By hand: the notes are in `papelera/<when>/`.

**Something failed?** “Copiar informe de errores”, in “Ajustes”, copies what went wrong in the server and where in the code, to hand to a bot. You see the text first. It holds no messages, titles, paths of your PC or keys, and nothing is sent.

**Read-only**, to show the board without fear. “Solo lectura”, in “Ajustes”, is for this browser only and is remembered; the sign at the top has the way out. `node server.js --solo-lectura` (or `soloLectura` in the config) is for everyone who opens the board: the server refuses every write from the page, and the page cannot turn it off. Both take away editing, dragging, creating, deleting, restoring and writing to an AI; reading, searching, filters, photo, ZIP, skins and avatars stay. AIs that sign with `tarea.js` go on working, and so do the automatic copies.

To recover from a copy, by hand: close the board, open the ZIP with a double click, and copy the notes you want into the tasks folder. Nothing in the ZIP needs the board.

## Local security model

- The server binds only to `127.0.0.1`.
- Requests must send a matching `Host`: `localhost` or `127.0.0.1` plus the port, or the host of `origin` if it is set. Anything else, and anything from Tailscale Funnel, gets HTTP 403. Writes also require the `Origin` that goes with that host, and `Content-Type: application/json`.
- Responses set `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff`.
- With `--solo-lectura`, every write request gets HTTP 403. The switch in “Ajustes” only guards that browser: it is there against slips, not against people.
- Note writes are atomic and use optimistic locking (`expect`). A stale write gets HTTP 409.
- Files are read by task and item, never by a path from the browser: text and images only, with a size cap, inside the tasks folder or the folders of the task's Claude chats (links resolved), never hidden files, keys or credentials. They are shown as text, never run.
- Note, file and chat text is escaped before it is rendered.
- The process never stores passwords or tokens. Chat folders of other apps are read only.

This folder is meant as a public, generic base. Keep personal `config.json`, `lecturas.json`, `permisos.json`, `frecuentes.json`, `filtros-guardados.json`, task notes, and `prs.json` out of git.
