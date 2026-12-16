# Task chat context index (CHAT-INDEX.1)

First step of the task chat redesign: the right context for each message is found by itself, with no chips and no
manual picking. This step lays the base (`chat_context/`, pure Python, stdlib `sqlite3`) behind a flag that is
**off by default**. With the flag off the app behaves exactly as before.

## Turning it on

Settings › Chat › **Context index for task chats (beta)**, or in `config.json`:

```json
{"chat": {"index": true, "index_budget": 6000}}
```

`index_budget` is optional (characters, 1,000–50,000; default 6,000). With the flag on, in a task chat:

- **Copy context** copies the retriever's block instead of the pack and card block.
- **What would be sent** opens a read-only window: the block, its sources with their scores, the size against the
  budget and whether FTS5 or the simple search answered. It sends, marks and starts nothing.

The composer's current text is the message the block is built for.

## What is indexed

One index per project, with a room column. A project folder holds its own room and one room per task under
`tasks/<slug>/`:

| Source | Kind |
|--------|------|
| `TASK.md`, the project's `CONTEXT.md` | `task` |
| `chat.md`, cut per entry | `chat` |
| `tools.md` | `tools` |
| text files in `resources/` | `resource` |
| other files in `resources/` | `file`: name, type and size only |
| the card's notes, decisions, comments and body | `note`, `decision`, `comment`, `task` |

Text is redacted (`redaction.redact`) and stripped of control characters when it is indexed. Paths are kept relative
to the project folder. Symlinks are never followed; a file is read up to 256 KB (`chat.md`: its last 256 KB).

Before each query, every file's mtime and size are compared with what was indexed; only a changed file is cut and
indexed again, and a removed file leaves the index. App data is kept by hash and redone only when it changed.

The index is a cache in the app data dir (`chat_index/<project>-<hash>.sqlite3`), never in the vault or in git; it
can be deleted at any time. FTS5 is probed when the index opens; without it the same table is searched by file name
and text, newest first.

## How a block is built

`ContextRetriever.build(task, prompt, session)`:

1. Query: the words of the message and the task title, lower case, each quoted and joined with `OR`. FTS syntax,
   quotes and paths in the message are never passed through.
2. Score: normalised BM25 × type weight × recency (half-life 14 days); a chunk from another room of the project
   counts half.
3. The task header and the last digest are always in. Then the best chunks, deduplicated, while the whole block fits
   the budget.
4. With a session, chunks already sent in it (same id and hash) are left out. The sent set lives in a sidecar
   `chat.ctx.jsonl`: session, chunk id and hash per line, never text. Copy context and the preview do not write it;
   a send does (CHAT-COMPOSER.3, `docs/chat-composer.md`).

No embeddings in v1.
