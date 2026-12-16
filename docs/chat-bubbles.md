# Task chat bubbles (CHAT-BUBBLES.2)

Second step of the task chat redesign: the task chat looks like a chat, and one store and one event model serve both
the desktop and, later, the phone page. Behind a flag that is **off by default**; off, the chat dock is as before.

## Turning it on

Settings › Chat › **Chat bubbles in task chats (beta)**, or in `config.json`:

```json
{"chat": {"bubbles": true}}
```

It applies at once to the open chat. With a CLI picked (Claude, Grok, Cursor), the transcript becomes bubbles:

- Yours on the right in maroon and gold; each CLI's on the left in dark grey, its name, edge stripe and portrait in
  its own colour. Every bubble shows its time. App lines (a new session, a refusal) are small centred lines.
- A CLI's turn is one bubble: its tool lines (`▸ Read …`), its text and its result line.
- While a CLI answers, its bubble says *writing…* and carries **Stop**, the same stop as the composer's Stop button.
  A stopped turn ends with `[stopped]`.
- A right click on a bubble copies its text.
- A long chat loads newest first, upward, in slices of at most 8 ms of the Tk loop: the end shows at once and the
  window never freezes. Resizing lays the bubbles again the same way.

Launching does not change: a CLI starts only on Enter or Send, with the same argv, `shell=False` and stdin.

## `ChatStore` (`chat_context/store.py`)

The one reader and writer of a task chat. Append only; one `Entry` (`who`, `role` owner/cli/app, `text`, `clock`,
`ts`, `cli`, `kind` speech/tool/note/ok/error) from both sources:

| Room | Source | Format |
|------|--------|--------|
| Vault task room `task:<slug>`, the Atelier | the room's `chat.md` (the Atelier: the day's journal) | today's `### HH:MM · who`, unchanged |
| Board card chat, topic room | the room's channel log | today's records (`user` ↔ `<cli>:room`, icon = kind) |

The room pane's prompt and reply lines, the Atelier and room journals and the vault board's card lines all write
through it. Text is redacted on write. chat.md keeps line breaks; the channel keeps one line per record, as before.

## `ChatViewModel` (`chat_context/view_model.py`)

Pure Python; every event is a JSON object:

| Event | Fields |
|-------|--------|
| `message` | `id`, `role`, `cli`, `who`, `clock`, `color`, `parts` (`kind`, `text`), `streaming` |
| `delta` | `id`, `part`: one more line for the open bubble |
| `done` | `id`, `outcome` (ok, error, stopped, timeout), `notes` (the task updates) |
| `using_changed` | `line`, `items` (source, label, kind, terms, chars), `chars`, `budget`, `skipped`, `fts` (`docs/chat-composer.md`) |
| `attached` | `id`, `name`, `size`, `where`, `clock` (CHAT-ATTACH.4, `docs/chat-attach.md`) |

The Tk view (`cli_avatars/app/chat_bubbles.py`) renders these events only; `BubblePane` (`bubble_pane.py`) is the
room pane with the flag read on every show.
