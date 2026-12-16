# Task chat digest and per-session delta (CHAT-DIGEST.6)

Sixth step of the task chat redesign: the CLI keeps the thread's digest itself, in the same turn you started, and a
resumed session never gets context it already has. No extra process. Behind `chat.index` (off by default); off, the
send is dev's.

## The TASK digest line

A task chat's send asks the CLI to end its reply with one line:

```
TASK digest: <the thread so far in one line: goal, what was decided, what is open>
```

When the turn ends `ok`, the reply's **last** such line becomes the room's latest digest. It is stored in the index as
`@<room>/digest` (kind `digest`), and every later send carries it as `last digest:` (always in, like the task header)
in place of the card's summary. With no digest yet, or after the index cache was deleted, the card's summary stands
in until the next reply.

The reply is untrusted data. Only a whole line of its own counts: a line inside a code fence (```` ``` ```` or `~~~`),
an indented block, a quote (`>`) or a list item never does. The text is cut to 600 characters, ANSI escapes and
control characters (NUL, direction marks) are stripped, secrets are redacted (`redaction.redact`), absolute and home
paths become `@external/<hash>` and `../` steps are dropped. It is never a path and never run. FTS syntax in it is just
text: queries are always built from plain quoted words.

The «using» detail shows the digest itself on its `thread digest` row.

## Sent set per session

Each send carries only the pieces this CLI session has not been sent yet (same id and hash). The set lives in the
sidecar `chat_index/<project>-<hash>.chat.ctx.jsonl` in the app data dir (session, piece id, hash; never text), so it
survives a restart. A changed file or note has a new hash and is sent again; **New session** starts a new set.

When a turn ends, its pieces also join the set under the session id the CLI **reported**. Before, a Grok session the
app named (`-s <id>`) but that reported another id, or a Cursor session without a pre-named id, could get the full
context once more on its second turn.
