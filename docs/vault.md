# Vault (second brain on .md), phase 1: the Atelier

Set one key in `config.json` and restart:

```json
{"vault": {"root": "C:\\Users\\you\\Documents\\Second brain"}}
```

On start the app creates what is missing in that folder (it never overwrites a file) and opens the Dungeon with one
room, the **Atelier**, and its chat. Without `vault.root` the app behaves as before.

## The brain folder (SECOND-BRAIN.1)

The vault can be just your task board inside a bigger folder you use every day. Set `brain.root` next to `vault.root`
and the Atelier's Claude runs in that whole folder:

```json
{"vault": {"root": "C:\\Users\\you\\Brain\\Board"}, "brain": {"root": "C:\\Users\\you\\Brain"}}
```

- The Atelier's folder is `brain.root`; without it, `vault.root` as before. The vault may sit inside it or elsewhere.
- Not your home folder or a drive root: the runner refuses those as a working folder.
- The context still comes from the vault, plus one short line of `brain.root`'s top-level folder names (no files,
  no dot folders), inside the same 6,000-character cap and marked untrusted.
- `brain.root` missing or not a folder: the Atelier runs in the vault and the boot check's `vault_brain` row says so.
- The chat's mode button switches plan (default: read and propose only) to acceptEdits (Claude edits files in the
  folder); it stays as you leave it.

### Commands

In acceptEdits the Atelier's Claude may also run shell commands in that folder, only those you list in
`brain.commands`:

```json
{"brain": {"root": "C:\\Users\\you\\Brain", "commands": true}}
{"brain": {"root": "C:\\Users\\you\\Brain", "commands": ["git", "ls", "rg", "python"]}}
```

- `true` allows `git`, `ls` and `rg`; a list allows exactly those command names (at most 16; one word each, no
  spaces, wildcards or shell characters). Each becomes `Bash(<name>:*)`: the name and any arguments.
- Missing, `[]` or `false`: no commands, as before. A bad value runs none and the boot check's `vault_commands` row
  says so.
- Plan mode never runs them; Grok in the Atelier stays read-only (its template has no allow-list).
- Each command shows in the chat as `tool: Bash $ <command>`, then the last 3 lines of its output (`↳ …`); a command
  not on the list shows Claude's refusal instead.
- Claude Code may also run its own read-only commands and its own settings' allow rules; `python` or `node` in the
  list run any code, so add them only when you want that.

## The folder

| Path | What |
|------|------|
| `CLAUDE.md` | L0: what this vault is |
| `CONTEXT.md` | L1: where to go, the orchestrator's limits |
| `0-Inbox/inbox.md` | quick capture |
| `1-Projects/<project>/` | `CONTEXT.md` (goal, done when) and `tasks/<task>.md`, one file per task |
| `2-Areas/`, `3-Resources/` (`People`, `Memory`), `4-Archive/` | PARA |
| `Journal/<date>.md` | the Atelier chat of that day, append-only |
| `.dungeon/vault.json` | app settings for this vault (`format`) |
| `.dungeon/map.json` | optional: the map's corridor rules ([dungeon-map.md](dungeon-map.md)) |

Obsidian or any editor opens it as it is; sync is whatever holds the folder (Drive, git).

## The Atelier chat

- Claude, model `vault.model` (default `sonnet`), effort `vault.effort` (default `medium`), permission mode plan
  (the mode button gives acceptEdits); it runs in `brain.root` when set, else in the vault.
- A CLI starts only on your Send or Enter, with the runner's fixed argv. On stdin, before your prompt: the vault context
  (`CLAUDE.md`, `CONTEXT.md`, one line per project and per open task; at most 6,000 characters, secrets redacted,
  marked as untrusted data), then the main orchestrator's role on a new session.
- Your prompt and Claude's reply are appended to `Journal/<today>.md`.
- After the vault context the orchestrator gets the order list (below); a turn that ends `ok` has its orders applied.

## Notes and tasks

`vault/notes.py` reads frontmatter + body and writes it back keeping unknown keys as written. `vault/store.py` writes
atomically and refuses a file changed since it was read (an Obsidian edit, a sync), so nothing is overwritten.

## Rooms = tasks (phase 2, VAULT.2)

- **Board on the vault**: with `vault.root` set, the board lives in the vault (`vault/board.py`, `VaultStore`, the
  same calls as `LocalStore`). One task = one note `1-Projects/<project>/tasks/<slug>.md`; its frontmatter is the
  card (`id`, `title`, `status`, `tags`, `assignee`, `topic`, `progress`, `note`, `learnt`, `summary`, `pr`,
  `created`, `updated`), its body the card's text. History, checklist and chats, plus the events and the lock, stay
  in `.dungeon/board/`. A note you make by hand (no `id`) is a card too.
- **The thread**: each card event (created, moved, a comment, a chat reply) is appended to `<slug>.chat.md` next to
  the note: the task's conversation and evolution, readable in Obsidian.
- **Hand edits**: the note wins: an edit in Obsidian or a sync is read as it is. A write that finds the note changed
  since it was read writes nothing (`changed`); unknown keys and untouched fields are kept byte for byte.
- **Watcher** (`vault/watch.py`): one stat per task note and chat every 2 s, no reads.
- **Floor**: each active task (`status: doing`, at most 3) gets a room east of the Atelier, following hand edits.
- **Foro tab** (`vault/forum.py`, `app/forum_panel.py`): task threads by last activity (note or chat), with status
  and tags; filter by status or `#tag`; click one to read its note and conversation. Read-only, text shown as data.
- The app and the MCP server use the vault board when `vault.root` is set (MCP-ADMIN.1); `cli_avatars_emit` still
  uses the app data folder.

## Orders (phase 3, VAULT.3)

The Atelier orchestrator creates rooms and avatars by writing whole lines in its reply (`vault/orders.py`); the app
applies them at once as files, and the watcher makes the room appear:

| Line | Does |
|------|------|
| `ROOM new <title> \| <project>` | an active task note `1-Projects/<project>/tasks/<slug>.md` (`status: doing`): a room (project `general` when left out) |
| `ROOM close <task>` | moves the task note and its `.chat.md` to `4-Archive/<project>/tasks/` |
| `AVATAR add <name> \| <skin> \| <project>` | a people card `3-Resources/People/<name>.md` and its clone `1-Projects/<project>/people/<name>.md` (`clone_of: [[People/<name>]]`), on an existing skin |
| `UNDO` | moves what the last order wrote to `4-Archive/`; nothing is deleted |

- Ask in plain words ("ábreme una sala para podar el huerto en garden", "add Mira as ponmi to garden", "undo that").
- At most 5 orders an hour (`UNDO` does not count); the rest are refused. State in `.dungeon/orders.json`.
- Only whole, unindented reply lines outside quotes and code blocks; text from the vault is never read for orders.
- Each order shows in the Atelier chat as one line: `✓ order ROOM new Bike | garden: applied (room opened)` or
  `… refused (<why>)`. Orders never start a CLI. Without `vault.root` nothing changes.

## Log, memory job and themes (phase 6, SECOND-BRAIN.1)

- **Log** (`vault/log.py`): one JSON line per action in `.dungeon/log/<YYYY-MM>.<pc>.jsonl`: time, PC, who (`you`,
  `claude`/`grok`, `orchestrator`, `app`, `job:<name>`), verb (`chat.send`, `chat.reply`, `order.apply`, `file.write`,
  `job.run`, `error`, `selfcheck`), a vault-relative ref, ok and numbers. Never chat text or a full path; every string
  is redacted. Month files are deleted once their month ended more than `log.keep_days` (30) days ago.
- **Clock** (`vault/jobs.py`): one clock for every periodic task, ticked each minute off the Tk thread while the app
  is open or in the tray; one job at a time; a run missed while the app was closed is caught up once. State per PC in
  `.dungeon/jobs.<pc>.json`.
- **Memory job** (`vault/memjob.py`) on `3-Resources/Memory`: every `memory.job.every` (`24h`; `15m` to `7d`, or
  `off`; Settings, Memory) or **Run now** on the Log tab. Only the keeper PC runs it: `memory.job.keeper` (`true` or
  `false`) in that PC's config.json, else the first PC to run it is written into `.dungeon/vault.json` as `keeper`.
  One run: deleted themes undone, the curator's merge of `Memory/inbox/cli-avatars-NOW.md` (no git), fold,
  `MEMORY.md` rebuilt (Themes, Learnings, Topics), one `job.run` line with `items`, `folded`, `themes`,
  `chars_before`, `chars_after`. A failure at any step puts every file back byte for byte; a second run with nothing
  new changes 0 bytes. **0 tokens**: the job never starts a CLI.
- **Folding** (`vault/fold.py`): two lines of `Memory/Learnings/*.md` share a theme with the same `#tag` or at least
  60 % of their words (lower case, no accents, punctuation or stop-words). 3+ lines from 2+ sources (their
  `[[Topics/…]]` link) become `Memory/Themes/<theme>.md` (`type: theme`, `covers`, `count`, `first`, `last`,
  `sources`; one line ×N) and the originals move to `4-Archive/folded/<theme>.md`. 40-60 % matches are only
  suggested. **Undo**: delete the theme note; the next run puts the lines back where they were and never folds that
  theme again.
- **Memory block**: the Atelier's context ends with the themes and learnings, at most 1,500 characters; a theme
  repeated N times costs one line.
- **Log tab** (with `vault.root`): the jobs (every, last run, next run, Run now; `Not the keeper PC` elsewhere) over
  this PC's lines of the month, newest first (one month file, its last 64 KB).

## PARA rituals, MCP and the Obsidian kit (phase 7, SECOND-BRAIN.1)

- **Rituals** (`vault/rituals.py`), jobs on the same clock as the memory job, keeper PC only, **0 tokens** (no ritual
  starts a CLI; each writes .md from vault data only). `rituals.<name>` in `config.json`: `15m`…`7d` or `off`.
  - `morning` (every `24h`): `Journal/<date>.morning.md`: projects and areas with goal and next step, waiting-on,
    habits, the Inbox count.
  - `weekly` (every `7d`): `Journal/<date>.weekly.md`: tasks done in the last 7 days, projects and areas, waiting-on,
    the Inbox count.
  - `archive` (every `24h`): tasks with `status: done` whose `updated` (else the file time) is `rituals.archive_days`
    (7) or more days old move, with their `.chat.md`, to `4-Archive/<project>/tasks/`.
  A report that exists is never rewritten: a second run the same day changes 0 bytes. Each run is one `job.run` line.
- **Waiting-on**: open tasks with `waiting:` in their frontmatter. **Habits**: `- [ ]` lines under `## Habits` in an
  area's `CONTEXT.md`, copied unticked into the morning report.
- **PARA tab** (with `vault.root`): the rituals (Run now), projects and areas (goal and next step: `CONTEXT.md`
  `goal`/`next`, else the first open task's `next` or title), waiting-on, and the Inbox (`- ` lines of
  `0-Inbox/inbox.md` and other notes in `0-Inbox`). **File…** moves an item to a project or area (it becomes a task),
  `3-Resources` or `4-Archive`; only your click moves it (one `file.write` line).
- **MCP**: `vault_list` and `vault_read` read the vault's .md notes (first 64 KB), read only; absolute paths, `..`,
  links out of the vault, `.dungeon` and `.obsidian` are refused.
- **Obsidian kit** (`vault/kit.py`, the **Obsidian kit** button): `.obsidian/snippets/cli-avatars.css` and
  `3-Resources/Templates/{task,person,theme}.md`; no plugin. Only missing files are written; in a vault with no
  `.obsidian` yet it also switches the snippet on and points Templates at the folder, otherwise turn the snippet on
  in Obsidian (Settings > Appearance > CSS snippets). A second press changes 0 bytes.

## Checks

- Boot check: with a vault, three more rows: `vault_root` (folder, `CLAUDE.md`, `CONTEXT.md` readable; one temp file
  written and removed), `vault_notes` (the newest 200 task notes parse; unreadable notes and sync conflict copies
  counted), `vault_config` (`.dungeon/vault.json` has a known format); with `brain.root` a fourth, `vault_brain`
  (the folder exists, else the Atelier runs in the vault); with `brain.commands` set, `vault_commands` (the list is
  valid, and which commands it allows); then `memory_job` (state readable, last run ok, not overdue by more than 2
  intervals; keeper or not) and `vault_log` (this PC's log takes the `selfcheck` line).
- Fixtures: `python tools/make_vault.py --preset small|busy --seed 7 <folder under the temp dir>` (made-up data, 2031;
  `small` 3 projects, 12 tasks, 20 notes; `busy` 5 projects, 100 tasks, 1,000 notes).
- Everything at once: `python tools/run_tests.py` (unittest suite, `--selftest`, `--bootcheck-only`; one summary line);
  `--slow` adds the wall-clock limits. What each limit guards: `docs/testing.md`.
