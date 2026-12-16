# Task chat composer and the «using» line (CHAT-COMPOSER.3)

Third step of the task chat redesign: you type and send; the right context rides along by itself, and you can see,
read only, what it was. No chips, no manual pick.

## The composer

With either redesign flag on (`chat.bubbles` or `chat.index`, Settings › Chat) the composer is a multiline box:

- **Enter** sends, **Shift+Enter** breaks the line; no other key sends. The box grows with its lines (up to six),
  then scrolls.
- A CLI starts only on that Enter or a click on **Send**: the same fixed argv, `shell=False`, the prompt on stdin,
  no `--add-dir`.

Both flags off, it is dev's one-line entry: every Enter sends.

## What a send carries (`chat.index` on)

In a task chat (a board card's chat or a vault task room), the send no longer opens with the task's pack. It carries
`ContextRetriever.build(task, prompt, session)` (`docs/chat-index.md`): the task header, the last digest and the best
pieces for the message, within the budget, plus the task's update rules (`TASK check …`, `TASK summary …`).

Only the delta: the pieces a CLI session was already sent are left out, and so are their copies. Once the CLI starts,
the pieces it got join that session's sent set in the sidecar `chat_index/<project>-<hash>.chat.ctx.jsonl` in the
app data dir: session, piece id and hash per line, never text, never in the vault or git. A fresh session whose id
the CLI reports only when it answers (Claude) is written under that id when the turn ends. A new session gets
everything again.

With the flag off, or in a room that is not a task chat, the send's stdin is dev's.

## The «using» line

One discreet line over the composer: `using: TASK.md · thread digest · activity.py · 2 earlier messages`, what the
last message in this room carried. A click on it opens the detail, a read-only panel rising over the transcript:

| Column | |
|--------|-|
| source | the file relative to the task room, `notes`/`decisions`/`comments`/`body` for the card's data, `task header`, `thread digest` |
| kind | task, note, decision, chat, resource, … |
| matched terms | the message's and the title's words found in it; `always in` for the header and digest |
| size | its characters |

Under it: the total against the budget, how many pieces were left out as already sent in this session, and whether
FTS5 or the simple search answered. When nothing new was found the line says `nothing new · N already sent`.

The line renders the `using_changed` event (`chat_context.using.summary`), the same one the phone page will read.

## Ranking

The task title's own words are searched apart from the message's and count 0.3 of them, so a file full of the
title (or named after it) no longer outranks the note the message is about.
