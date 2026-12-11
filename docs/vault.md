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

Obsidian or any editor opens it as it is; sync is whatever holds the folder (Drive, git).

## The Atelier chat

- Claude, model `vault.model` (default `sonnet`), effort `vault.effort` (default `medium`), permission mode plan
  (the mode button gives acceptEdits); it runs in `brain.root` when set, else in the vault.
- A CLI starts only on your Send or Enter, with the runner's fixed argv. On stdin, before your prompt: the vault context
  (`CLAUDE.md`, `CONTEXT.md`, one line per project and per open task; at most 6,000 characters, secrets redacted,
  marked as untrusted data), then the main orchestrator's role on a new session.
- Your prompt and Claude's reply are appended to `Journal/<today>.md`.
- In this phase the orchestrator only answers: it does not create rooms or files.

## Notes and tasks

`vault/notes.py` reads frontmatter + body and writes it back keeping unknown keys as written. `vault/store.py` writes
atomically and refuses a file changed since it was read (an Obsidian edit, a sync), so nothing is overwritten.

## Checks

- Boot check: with a vault, three more rows: `vault_root` (folder, `CLAUDE.md`, `CONTEXT.md` readable; one temp file
  written and removed), `vault_notes` (the newest 200 task notes parse; unreadable notes and sync conflict copies
  counted), `vault_config` (`.dungeon/vault.json` has a known format); with `brain.root` a fourth, `vault_brain`
  (the folder exists, else the Atelier runs in the vault); with `brain.commands` set, `vault_commands` (the list is
  valid, and which commands it allows).
- Fixtures: `python tools/make_vault.py --preset small --seed 7 <folder under the temp dir>` (made-up data, 2031).
- Everything at once: `python tools/run_tests.py` (unittest suite, `--selftest`, `--bootcheck-only`; one summary line).
