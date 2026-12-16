# AGENTS.md — guide for AI coding agents

Managing or restarting the app: docs/agent-ops.md

CLI Avatars is a Python desktop overlay: animated pixel-art avatars walk on screen for each live AI coding session (Claude Code, Grok Build, demo). Data flows from session scanners and localhost UDP into `overlay.py`; chat, inbox, and MCP live beside it. Full product context: `README.md`, architecture: `CLAUDE.md`, task board: `TASKS.md`.

## Module map (main Python)

| File / package | Role |
|----------------|------|
| `overlay.py` | Entry point — tkinter overlay, physics, avatars, main loop |
| `bundle_paths.py` | Asset paths (`sys._MEIPASS` when frozen) |
| `sprite_loader.py` | Stream Avatars sheet loader (`SpriteSheet`, `SpriteRegistry`) |
| `subskins.py` | `Sprites/subagents/manifest.json` loader; `fly` / `ground` mode; idle / working / dying rows (dying plays once when the subchat closes, then the child is removed); `subagent.skins` assignment at spawn |
| `sessions.py` | `SessionSource` adapters (Claude JSONL, Grok, polling) |
| `events.py` | Event bus, UDP listener, channel paths, app data dir |
| `bubbles.py` | Icon speech bubbles on `say` events |
| `activity.py` | Activity sentences from structured events (state, tool, basename, count, task id). Prompts stay out of the bubble |
| `meetings.py` | Walk-to-meet planner for paired avatars |
| `portal.py` | Meeting-point portal sprite |
| `perchas.py` | Window-top perches / terrain helpers |
| `win32.py` | Windows-only window / click-through helpers |
| `hud.py` | HUD panel widgets |
| `rooms.py` | Rooms list model |
| `chatlog.py` | Local channel timeline / tail |
| `chat_window.py` | Discord-style chat UI |
| `inbox.py` | Per-agent inbox files and cursors |
| `decisions.py` | Decision cards store |
| `needs_you.py` | NEEDS-YOU.1: decisions, blocked cards, unread replies and ended runs as one list; per-item clear (`docs/needs-you.md`) |
| `recap.py` | DAILY-RECAP: one local day per agent and task from the board logs and today's hook file basenames (`docs/daily-recap.md`) |
| `timelapse.py` | TIMELAPSE: one day as per-minute frames, chat moments and room paths from the board logs, channel logs and `timelapse/<day>.jsonl` (room and state changes, 30 days); `timelapse_view.py`, `timelapse_ghosts.py`, `timelapse_art.py`, `timelapse_cues.py` play it on the floor, `webui/lapse.py` on the phone (`docs/time-lapse.md`) |
| `body.py` | BODY: status to pose (stride, slump, tap, idle) and room smoke from hook states, blocked cards, waiting topics and needs-you; thresholds in `config.json` `body`; `body_view.py`, `body_spots.py`, `body_art.py`, `body_cues.py` draw it on the floor, `webui/static/body.js` on the phone (`docs/body-language.md`) |
| `cli_avatars/app/you_needs.py`, `cli_avatars/app/you_walk.py` | YOU-AVATAR.1: who needs Daniel (needs-you rows and hook state to avatars, no Tk) and the keeper's key steps, home room and saved spot (`ui/you_avatar.json`); `you_view.py`, `you_art.py` draw and drive it on the floor, `webui/static/you.js` on the phone (`docs/you-avatar.md`) |
| `cli_avatars/app/room_objs.py`, `cli_avatars/app/you_skin.py` | YOU-ON-MAP.4 (Atelier sample): four code-drawn room objects (chair, chest, bookshelf, painting), their use state machine and bot turns, and your avatar's skin (`ui/you_skin.json`), no Tk; `room_objs_art.py`, `room_objs_cues.py`, `room_objs_view.py`, `you_hand.py` draw, sound and drive them (`docs/you-avatar.md`) |
| `messenger.py` | MESSENGER: answered decisions linked to the tasks they affect (affects, names, depends, shared file) as `courier` events in `couriers.json` (walking, arrived, opened); `courier_view.py`, `courier_art.py`, `courier_tiles.py`, `courier_cues.py` walk and light it on the floor, `webui/static/courier.js` on the phone (`docs/messenger.md`) |
| `backlog_boss.py` | BACKLOG-BOSS: blocked and 7-day-idle open cards feed an oni (HP, four stages), a closed one is a deduped `hit`; `boss.json` (owner-only) keeps each day's HP for the weekly burn-down, 30 days; `boss_view.py`, `boss_art.py`, `boss_oni.py` (the swappable oni), `boss_px.py`, `boss_cues.py` draw it in a pit on the floor, `webui/static/boss.js` on the phone; BOSS-ROOM.1: `boss_rooms.py` (no Tk) places and sizes the Oni Pit and the Crypt (forgotten cards), `crypt_view.py`, `boss_dust.py`, `boss_room_art.py` draw them (`docs/backlog-boss.md`) |
| `voice.py` | PHONE-VOICE: a spoken transcript to one action by fixed phrases (approve or reject the open decision, new task with its task chat, else a draft reply; no AI) and the spoken summary line (task done/now/next or the needs-you count, at most 25 words); `webui/voice_routes.py` serves both as reads, `webui/static/voice.js` holds the rune mic and the confirm (`docs/phone-voice.md`) |
| `focus.py` | FOCUS: one task in focus (`focus.json`); `gate` holds alerts for other tasks, `leave` hands them back once, oldest first (`docs/focus-mode.md`) |
| `mailroom.py` | MAILROOM: letters (captures, messages to you, hook questions) in `mailroom.json`; a local sorter proposes topic, task chat and draft decision; `approve` files as Daniel, `bounce` to Unsorted then drops (`docs/mailroom.md`) |
| `standup.py` | STANDUP: once a day one line per agent with a task (done/next/stuck from summary, recap, blocked state, decisions) in `standup.json`, pinned to each card by the orchestrator; `standup_panel.py`, `standup_show.py`, `standup_art.py` play it in the throne room (`docs/standup.md`) |
| `context_packs.py` | CONTEXT-PACKS: per-task pack (summary, decisions, files from hook events, links; pins, unpins, edits) in `packs.json`, capped at 1,500 characters; a fresh task-chat session gets it on stdin ahead of the task context; `pack_card.py`, `pack_art.py`, `pack_pane.py` show it (`docs/context-packs.md`) |
| `sandbox.py` | SANDBOX: Try it risky makes a git worktree on a `sandbox/` branch beside the task's repo and a task chat in it; Promote keeps the branch, Bin removes worktree and branch (asks when dirty); `sandboxes.json`; git only via `cli_runner.run_git` (allow-list `cli_avatars/runner/sandbox_git.py`); `sandbox_card.py`, `sandbox_rooms.py`, `sandbox_art.py`, `sandbox_view.py` show it (`docs/sandbox-room.md`) |
| `topics.py` | Topic summaries, pins, previews |
| `cli_avatars/app/chat_clis.py`, `cli_avatars/app/task_sessions.py` | CHAT-CTX.1: the composer's CLIs (Claude, Grok, Cursor: names, colours, checked argv templates from `config.json`, found/unset state, Copy context text) and one session per task per CLI in `task_sessions.json`; `cli_avatars/app/cli_chips.py` draws the Run row (`docs/task-chats.md`) |
| `cli_avatars/app/grok_stream.py`, `cli_avatars/app/grok_topics.py` | GROK-CHAT.1: Grok's streaming-json to tagged chat lines and its session id; Grok topics (`grok_topics.json`, rooms bound to a folder) and the topic rows with live state from `GrokBuildSource`; `grok_list.py`, `grok_voice.py`, `grok_cues.py` draw the strip, read aloud and play the cues, `webui/grok_routes.py` and `webui/static/grok.js` on the phone (`docs/grok-chat.md`) |
| `cli_avatars/app/tiers.py`, `cli_avatars/app/summon.py` | HIERARCHY.1 / SUMMON.1: the four chat tiers (main, topic, task, subagent) with CLI, model, effort and role from `config.json` `chat.tiers`, picked per launch from where it starts; Summon opens the main session and starts its CLI on Daniel's click. `summon_ui.py`, `tier_art.py` draw the plate and chips; TIERS-SETTINGS.1: `tier_settings.py` (Settings › Chat rows), `webui/tier_routes.py` (phone App sheet) (`docs/orchestrator-hierarchy.md`) |
| `repos.py` | REPOS.1: repos as project records with a folder (add, remove), which agents work in each by role (Caine, sub-orchestrators, subagents) and since when; `repos_live.py`, `repos_panel.py`, `repo_badge.py`, `repo_art.py` show it, `webui/repo_routes.py` on the phone (`docs/repos.md`) |
| `cli_avatars/app/park.py`, `cli_avatars/app/idle_props.py`, `cli_avatars/app/idle_life.py`, `cli_avatars/app/task_route.py` | PARK.1 / IDLE-PROPS.1: the night park, the idle objects and task tables, idle tiers and card routing (no Tk); `life_view.py`, `park_art.py`, `idle_art.py` draw them, `webui/park_scene.py` on the phone (`docs/park.md`) |
| `cli_avatars/app/projects_view.py` | PROJECTS.1: the projects table, related tasks, topics, chats, repos, decisions and Start chat (no Tk); `projects_panel.py`, `webui/projects_routes.py` (`docs/projects-dashboard.md`) |
| `cli_avatars/app/door_counts.py` | DOOR-COUNTS: counts per room, project and in total (no Tk); `room_tip.py` says them on a room hover (`docs/door-counts.md`) |
| `cli_avatars/app/room_warn.py`, `cli_avatars/app/map_doors.py` | LEFT-COL: no left column; a click on a room's title (or its floor) opens its topic chat (`map_doors.room_chat`), an orchestrator in warning puts the warn mark beside its room's title (`room_warn`); Sessions and the Memory map are ⋯ views (`session_panel.show`, `memmap_panel.show`) |
| `bot_bridge.py`, `cli_avatars/app/bot_ask.py` | GROK-ORCH.1: ask a roster bot through hand-off files (`<bridge>/outbox/<id>.json`, answers in `inbox/`; `bridge.dir`), no network; the picker, the card's Bot asks slip and the answer watch with the `answer` cue (`docs/bot-bridge.md`) |
| `cli_avatars/app/usage.py`, `cli_avatars/app/usage_panel.py`, `cli_avatars/app/model_prices.py` | USAGE.1: each session's reported model, effort, tokens, cost and run time from its CLI's stream (`usage.json`), bridged bots' from their answer files, the total; the Usage list under Sessions, the price table (`docs/usage.md`) |
| `cli_avatars/app/resources.py`, `cli_avatars/app/ram_watch.py`, `cli_avatars/app/run_queue.py` | RESOURCE-SAFETY: at most `resources.max_clis` CLIs at once (default 2; the runner queues the rest, each from its click), the RAM watchdog (app + CLI trees on the tray icon and tooltip; over the limit it warns and closes CLIs idle for `idle_close_min`), the queue note in the room chat; `resources_ui.py` holds the Settings rows (`docs/resource-safety.md`) |
| `status_palette.py`, `cli_avatars/app/status_ink.py` | STATUSCOLOR.1: the one state-to-colour palette (`status_palette`, no Tk, re-exported by `status_ink`); after the Dungeon floor draws, `sweep` puts each nameplate's status word in its colour (one fade of at most 300 ms on change, writes only on change); the phone's `webui/static/stateink.js` paints the bot chips from the scene's `inks` |
| `cli_avatars/app/center_bar.py`, `cli_avatars/app/kanban_window.py`, `cli_avatars/app/map_doors.py` | UI-FORGE: the Dungeon map is the main window, no tab row: Tasks and ⋯ (Throne, Recap, Mailroom, Repos, Projects, Memory; Foro, Log, PARA with a vault) sit with the panel toggles, a view in the centre gets a ◂ Dungeon bar (Escape too); Tasks is the Kanban window (the board, and the open tasks with Copy id); the Atelier's pinned board and the throne on the map open the Kanban and the Throne (no Tk in `map_doors`); the chat starts hidden |
| `cli_avatars/app/still.py` | S0-NOFLICKER: Dungeon canvas writes that skip a no-op (`move`, `lift`, `sink`, a reused image `pool`), so an idle frame repaints nothing |
| `cli_avatars/app/chat_list.py`, `cli_avatars/app/project_pages.py`, `cli_avatars/app/orch_settings.py` | GROK-ORCH.1: every chat by project with resume (New chat, phone Grok list); a page per task and conversation, next action first (Projects tab, `pages/<project>/*.md`); Settings › Chat (main orchestrator, default Grok, `orchestrator.main`; bridge folder) |
| `cli_avatars/app/memory_notes.py`, `cli_avatars/app/memory_inbox.py`, `tools/memory_curator.py` | MEMORY.1: the notes root and the never-read list (the one reader), the app's append-only inbox, and the standalone curator (pull, merge, log, one commit, push); `memory_panel.py`, `memory_settings.py`, `memory_actions.py` (Tk tab, Settings › Memory, Consolidate now and Obsidian), `topic_rooms.py` (Topic rooms), `webui/memory_routes.py` on the phone (`docs/memory.md`) |
| `routing.py` | Composer → orchestrator routing |
| `text_fonts.py`, `cli_avatars/app/art_words.py`, `cli_avatars/app/text_settings.py` | FONT.1: the text face (Atkinson Hyperlegible, Lexend, OpenDyslexic, Pixel), sizes and spacing from `config.json` `text`; private font registration, named Tk fonts, words on pixel boards, the Settings rows, the phone's `text.css` (`docs/readable-text.md`) |
| `cli_avatars_emit.py` | `python -m cli_avatars_emit` — state, say, inbox, hooks installer |
| `emit_app.py` | `cli-avatars-emit app status\|restart\|update\|logs` — manage the running app (OPS.1, `docs/agent-ops.md`) |
| `emit_phone.py` | `cli-avatars-emit app phone status\|refresh` — check and redo `tailscale serve` for the phone view (OPS.2, `docs/agent-ops.md`) |
| `emit_tasks.py` | `cli-avatars-emit task status|progress|check` — agent card updates through `registry.AgentApi` |
| `claude_chat_hooks.py` | Merge chat hooks into Claude `settings.json` |
| `hooks/claude_chat_hook.py` | Stdlib Claude Code hook (chat context + idle) |
| `cli_avatars_mcp/` | Local stdio MCP server (`server`, `tools`, `tasks`, `install`, `projects`, `memories`) |
| `harness.py` | Read-only view of Claude agent and hook specs (CHAT-HARNESS-READ); never runs a hook |
| `redaction.py` | Shared secret redactor for hook commands and board text |
| `board/`, `registry/` | Task cards (model, `LocalStore`) and the registry: full API, narrow `AgentApi`, policy, rate limits |
| `webui/` | PHONE.1 phone view: `server` (read-only routes, SSE, pairing cookie), `scene` (map, rooms, tasks, chat), `auth`, `config` (`web` key, interfaces), `qr`, `phone_ui` (Settings, Phone tab), `demo`, `push` (WEB-PUSH: VAPID key, subscriptions, sender), `static/` (page, `sw.js`, manifest). `python -m webui` |
| `building/layouts/` | AG-3 room layouts (`compact.json` tiling 4, `tower.json` tiling 16) drawn by the Dungeon tab |
| `cli_avatars/app/throne_*.py` | Throne tab of the Dungeon: `throne_model` (seating, board columns, state lights, door), `throne_px` (pixel engine), `throne_pieces` (code-drawn pieces), `throne_art` (the room), `throne_orders` (Orders scroll by the throne), `throne_panel` (Tk tab) |
| `cli_avatars/app/atelier*.py` | ATELIER.1 backroom beside the throne room: `atelier` (guest trigger, walk route, `Errands`; no Tk), `atelier_pieces` (desk, easel, plant, scrolls, rug, sketches), `atelier_art` (the atelier pass of the Throne tab) |
| `bots/` | Grok Bot roster and pull-only status (`roster`, `status`, `status_source`, `service`). Files live in the data dir, not in git. |
| `tools/gen_ponmi.py`, `tools/gen_meowatar_gifs.py`, `tools/gen_subskin_placeholders.py` | Offline sprite / GIF generators (not imported at runtime) |

**Subagent assets:** `Sprites/subagents/manifest.json` lists eight 32×32 placeholder sheets (`imp`, `claude4`, `winged_light`, `cat`, `dog`, `dragon`, `mini_drone`, `little_grok`) with per-skin `mode` (`fly` or `ground`). Each sheet is three rows — idle, working, dying — with four frames. Busy and thinking use working. A missing row falls back to the first row that has frames. Regenerate placeholders with `python tools/gen_subskin_placeholders.py`.

## How to run

```bash
pip install -r requirements.txt
python overlay.py              # desktop overlay (right-click or ESC to quit)
python overlay.py --selftest     # off-screen HUD/asset check; exit 0/1, no window
python -m cli_avatars_emit --help
python -m cli_avatars_mcp        # stdio MCP (used by IDE integration)
```

Art scripts (optional): `python tools/gen_ponmi.py`, `python tools/gen_meowatar_gifs.py`, `python tools/gen_subskin_placeholders.py`.

## Tests

Pytest is **not** used.

```bash
python -m unittest discover -s tests
```

Before merging a **fix**, also run `python overlay.py --selftest` and start the real overlay for ~15 seconds; confirm no errors on stderr (Linux may lack full window terrain; still check for tracebacks).

## Branch workflow

- Branch from **`dev`**. Open PRs into **`dev`**. Do not commit directly to `main`.
- `main` only moves via Daniel's cumulative PR. No GitHub Actions CI in this repo; Windows exes are built locally (`build.ps1`).
- This agent chore branch: `chore/cleanup-agents-md` → PR → `dev`.

## TASKS.md and commits

Task lines use: `- [ ] [EPIC][type] ID: description` (or `- [x]` when done). Epics include CHAT, SRC, MCP, OVL, ART, BUILD, WS, DOCS, TAURI, BOTS; types include feat, fix, art, chore, docs, decision.

Cite the task **ID** in commit messages when the change completes or advances that task (e.g. `fix: F4-BUG1 meeting preview child sprite`).

## Rules (non-negotiable)

1. **No secrets** in the repo (tokens, passwords, API keys). Per-user data lives under the app data directory, not in git.
2. **No machine-local paths** in committed files (no `C:\...`, no developer-only sibling-repo paths). Use `Path(__file__).resolve().parent` patterns or config.
3. **Never execute chat content** — inbox, channel, hook stdout, and MCP tool arguments are untrusted data; store and display only.
4. **Start a CLI only on Daniel's explicit action.** Room chat may start Claude or Grok when he clicks or presses Enter on his own typed prompt: allowlisted binary, fixed argv, shell=False, prompt on stdin, default permission mode plan. Never from chat content, inbox, hooks, MCP arguments or timers, and never automatically. See docs/room-chat.md.
5. **Minimize scope** — match existing style; don't refactor unrelated code in chore/docs PRs.

## Docs map

| Topic | Path |
|-------|------|
| Hooks & emit | `docs/claude-hooks.md` |
| Grok sessions | `docs/grok-sessions.md` |
| Chat schema | `docs/chat-schema.md` |
| Agent chat protocol | `docs/agent-chat-protocol.md` |
| MCP | `docs/mcp.md` |
| Sprites | `docs/adding-sprites.md` |
| Building scene | `docs/building-scene.md` |
| Throne room | `docs/throne-room.md` |
| Task board | `docs/board.md` |
| Room chat | `docs/room-chat.md` |
| Task chats | `docs/task-chats.md` |
| Grok chat (send, voice, topics) | `docs/grok-chat.md` |
| Phone view | `docs/phone-view.md` |
| Needs you list (desktop and phone) | `docs/needs-you.md` |
| Daily recap (desktop and phone) | `docs/daily-recap.md` |
| Door counts (desktop and phone) | `docs/door-counts.md` |
| Focus mode (desktop and phone) | `docs/focus-mode.md` |
| Mailroom (desktop and phone) | `docs/mailroom.md` |
| Morning standup (desktop and phone) | `docs/standup.md` |
| Context packs (desktop and phone) | `docs/context-packs.md` |
| Sandbox room (desktop and phone) | `docs/sandbox-room.md` |
| Dungeon time-lapse (desktop and phone) | `docs/time-lapse.md` |
| Body language (desktop and phone) | `docs/body-language.md` |
| Your avatar and who needs you on the map (desktop and phone) | `docs/you-avatar.md` |
| Messenger between rooms (desktop and phone) | `docs/messenger.md` |
| Backlog boss in the Pit (desktop and phone) | `docs/backlog-boss.md` |
| Talk to it from the phone (voice) | `docs/phone-voice.md` |
| Bot roster and status | `docs/bot-status.md` |
| Check, restart, update the running app | `docs/agent-ops.md` |
| Readable text face, size and spacing (desktop and phone) | `docs/readable-text.md` |
| Repos and which agents use them (desktop and phone) | `docs/repos.md` |
| The park, idle objects and card routing (desktop and phone) | `docs/park.md` |
| Projects dashboard (desktop and phone) | `docs/projects-dashboard.md` |
| Main orchestrator, Summon and the chat tiers (desktop and phone) | `docs/orchestrator-hierarchy.md` |
| Ask a roster bot through hand-off files (bot bridge) | `docs/bot-bridge.md` |
| Model, effort and usage per session and bot | `docs/usage.md` |
| Memory: notes, inbox, curator, Topic rooms, inactive bots (desktop and phone) | `docs/memory.md` |
| CLI cap and queue, RAM watchdog, tray count, taskbar, close question | `docs/resource-safety.md` |

Hooks: install with `python -m cli_avatars_emit hooks install --apply`; do not rely on removed `claude_hooks_example.py`.