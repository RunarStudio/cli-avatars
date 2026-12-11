# Grok chat (GROK-CHAT.1)

Talk to Grok Build from the Dungeon and the phone: type or speak, Grok answers in the same chat, the next message
resumes the same Grok session. Grok runs only on Daniel's Enter or Send tap, with a fixed argv, the prompt on stdin and
`shell=False` (AGENTS.md rule 4).

## Set up

1. Install Grok Build so `grok` is on PATH.
2. Run `grok login` once in a terminal (the app never logs in, never reads Grok's auth files or `chat_history.jsonl`).
3. Open a room in the Dungeon, pick **Grok** on the Run row, send once and click **Use this binary** to pin it.
4. Nothing else: Grok ships a default command. Override it in `config.json` only if your Grok build needs other flags.

Default command (from the Grok Build CLI docs, headless scripting and reference):

```json
{ "chat": { "clis": { "grok": {
  "argv":   ["-p", "--output-format", "streaming-json", "--no-auto-update",
             "--permission-mode", "dontAsk", "--sandbox", "read-only"],
  "resume": ["-r", "{session}"],
  "new":    ["-s", "{session}"],
  "model":  ["-m", "{model}"],
  "effort": ["--effort", "{effort}"]
} } } }
```

A first send names its session (`-s <uuid>` from `new`); later sends resume it (`-r <uuid>`). The template rules are
those of [task-chats.md](task-chats.md#how-each-cli-is-started): flags only, at most 16 parts, one `{session}` slot,
risky words refused, a refused template reads as unset and greys Grok with "no command set".

### Confirmed vs configurable

| Piece | Status |
|-------|--------|
| `-p` headless, `--output-format streaming-json`, `-r/--resume <id>`, `-s/--session-id <uuid>`, `-m`, `--effort`, `--sandbox`, `--no-auto-update` | confirmed in the Grok Build CLI docs |
| `--permission-mode dontAsk` for headless runs | confirmed in the enterprise docs |
| Session id in the output (`sessionId`) | confirmed for `json`; the app names the session itself, so resume works without it |
| Prompt on stdin | **not confirmed** (the docs show `-p <prompt>`); the app always writes it on stdin, never into argv |
| `streaming-json` event fields | **not confirmed**; the parser reads ACP-style `sessionUpdate` chunks, plain `text`/`delta` events and Claude's stream-json shape |

If your build needs the prompt as `-p`'s value, Grok cannot run from the app: the prompt never goes into argv.

## Start and continue a chat (GROK-ORCH.1)

- **Start:** **New chat** (toolbar, composer or Menu). Leave Topic on `+ New topic` with no name and no task, Grok
  picked (it is picked first while Grok is the main orchestrator), **Start**: a fresh `chat-<n>` room, "Grok chat n",
  opens with Grok on. Name it, pick a topic or a task for the other kinds of chat.
- **Continue:** the same card lists every chat, grouped by project (the newest project first, chats with no project
  last), each as `title · CLI · resumes · 3h ago`. One click opens it with its CLI picked; the next Enter resumes that
  chat's session (`-r <id>` for Grok, from `task_sessions.json`). The list and the sessions are files in the data dir,
  so they survive a restart.
- **Phone:** **◆ Grok** lists the same Grok chats under project headings; tap to read, type and Send as below.

## Main orchestrator (GROK-ORCH.1)

Grok is the main orchestrator unless Daniel picks another. **Settings › Chat › Main orchestrator** (Claude, Grok,
Cursor) saves `orchestrator.main` in `config.json` and applies at once: the next Summon starts it, the throne room's
chat picks its lane, New chat picks it first. A chat already running keeps going; nothing is stopped. With Grok on the
throne the app sends no `-m`/`--effort` unless `chat.tiers.main` names a model ([orchestrator-hierarchy.md](orchestrator-hierarchy.md)).

## Grok in the Atelier (GROK-SECOND)

With a vault on (`vault.root`, [vault.md](vault.md)) Grok is the Atelier's second backend next to Claude, **off by
default**: until **Settings › Chat › Grok in the Atelier** is ticked (`vault.grok: true` in `config.json`), the Grok
chip is greyed with how to turn it on and no Grok process is ever started (the chat, the phone, Summon and task chats
all get no Grok command). On, pick **Grok** or **Claude** on the Atelier's Run row, per chat:

- Grok gets the same capped vault context and order list as Claude; its reply's orders (`ROOM new`, …) apply the same
  way and the day's journal keeps it as a `Grok` entry.
- Grok stays **read-only** there: its command must carry `--sandbox read-only` (the default does), else it is refused
  with why; it gets no `brain.commands` (Grok documents no allow-list).
- The boot check's `chat_backends` row shows `Claude found, Grok off` (or `found`/`missing`); nothing starts for it.

Without a vault, Grok works as before.

## Ask a bot

From a Grok chat (or any chat or task card), **Ask a bot…** hands a question to one of Daniel's roster bots in their
own app, as a file: [bot-bridge.md](bot-bridge.md).

## Send

- **Dungeon:** open any room or task chat, pick **Grok** on the Run row, type, press Enter. The reply streams in
  as `Grok ›` lines in Grok's blue; tool steps show as `tool: <name>`, the end as `result: ok` or `result: error`.
- **Phone:** in a chat, **◆ Grok** opens the Grok topics list; tap a row to open it with the Grok lane on, then type
  and Send (needs `web.allow_writes`, CSRF and the binary pinned once on the PC).
- `POST /api/chat/<room>` takes `{"text": …, "cli": "grok"}`; a Grok topic room sends to Grok without `cli`.
- Claude and Grok on one message at once (Both lanes) is not offered.

## Voice

- **Phone in:** the rune mic on the Grok bar: hold, speak, read the caption, one **Send** tap (the tap is Daniel's
  Enter). Text stays available: type in the composer instead.
- **Phone out:** **Read aloud** speaks Grok's last reply with the browser's speech synthesis; **Auto** (auto-read) speaks
  each new reply when it lands (kept per browser). On a narrow screen a Grok chat hides the task list for room.
- **PC:** **Read aloud** and **Auto-read** on the Grok strip speak with Windows' built-in voice (SAPI). There is no PC
  mic: speak from the phone or browser view. Off Windows the button says so.

## Topics

The chat dock shows **◆ Grok topics** while Grok is the picked lane: one row per Grok conversation (a room, a task
chat or a Grok topic) with a diamond lit by state (answering, busy, thinking, idle, new), the last line and time.
Live state comes from `GrokBuildSource` (the sessions folder), matched by session id; rows never carry the id.

- Click a row: the composer switches to that conversation, with its own history and session.
- **+ New Grok topic:** a new room `grok-<n>` bound to the room shown (it runs in that room's folder), stored in
  `grok_topics.json` in the data dir (at most 60).
- Phone: the same list in the **◆ Grok** sheet (`GET /api/grok`), **+ New Grok topic** posts `/api/grok/topics`
  with `{"bound": <room>}`.

## Sound

`grok-send` (a glassy chirp) when a Grok turn starts and `grok-reply` (two bells) when it ends; Windows only, held in
focus mode like every cue.

## Tests

`tests/test_grok_chat.py`, `tests/test_grok_topics.py` (stub `tests/grok_fake.py`: no real CLI, network or key),
`tests/test_grok_orch.py`, `tests/test_grok_orch_ui.py`; the Atelier switch: `AtelierSwitchTest`,
`AtelierGrokReplyTest` and `ChatBackendsCheckTest` in `test_grok_chat`, `test_grok_orch`, `test_grok_sessions`.
