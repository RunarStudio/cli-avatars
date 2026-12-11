# Vault (second brain on .md), phase 1: the Atelier

Set one key in `config.json` and restart:

```json
{"vault": {"root": "C:\\Users\\you\\Documents\\Second brain"}}
```

On start the app creates what is missing in that folder (it never overwrites a file) and opens the Dungeon with one
room, the **Atelier**, and its chat. Without `vault.root` the app behaves as before.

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

- Claude, model `vault.model` (default `sonnet`), effort `vault.effort` (default `medium`), permission mode plan.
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
  counted), `vault_config` (`.dungeon/vault.json` has a known format).
- Fixtures: `python tools/make_vault.py --preset small --seed 7 <folder under the temp dir>` (made-up data, 2031).
- Everything at once: `python tools/run_tests.py` (unittest suite, `--selftest`, `--bootcheck-only`; one summary line).
