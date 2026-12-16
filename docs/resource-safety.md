# Resource safety (RESOURCE-SAFETY)

The app must never eat the PC while it is minimized, and you always see that it runs and what it costs.

## What it does

| Part | Behaviour |
|------|-----------|
| CLI cap | At most **2** CLIs (Claude, Grok, Cursor) started from the app run at once. A third Enter or Send is checked and queued: the room chat says `waits in the queue (#n)` and starts it by itself when a run ends. **Stop** takes a queued run out; it never starts. A CLI still starts only from your click or Enter (fixed argv, `shell=False`, prompt on stdin). |
| RAM watchdog | Every 5 s (15 s minimized) it adds up the app and each running CLI with its child processes. At the limit (default a quarter of the PC's RAM) it warns once in the tray and the app log, and closes CLIs that printed nothing for **10 min**, naming each one. A CLI that is printing is working and is never closed. |
| Tray icon | Always there while the app runs: a red badge with the number of running CLIs, the tooltip and the first menu line say `2 CLIs running · 1 queued · 1.3 GB RAM`. Windows may put a new icon in the overflow (^): drag it next to the clock, or Settings, Personalization, Taskbar, Other system tray icons, on. |
| Taskbar | **Minimize** iconifies: the app stays on the taskbar, never only in the tray. `--tray` (Start with Windows) starts minimized the same way. |
| Minimized | The Dungeon's rooms are not painted (T2557) and the session poll runs every 8 s instead of 2 s. The process walk (which processes are Claude) is skipped while no session changed, for up to 30 s, and reads a process's command line only once. |
| Close question | The `x` asks by default. **Minimize (keep running)** says the app, the agents, the taskbar button and the tray icon stay; **Close the app** says how many CLIs it stops. "Remember my choice" skips the question; Settings, "When I close" changes it. |

## Settings

Settings, Display, under "When I close": **CLIs at once** (1 to 6), **RAM limit** (Auto, 2 to 8 GB), **Close idle
after** (5 to 45 min). They live in `config.json`:

```json
{"resources": {"max_clis": 2, "ram_limit_mb": 0, "idle_close_min": 10}}
```

`ram_limit_mb` 0 is the automatic quarter of RAM.

## Measure a hidden idle run

`xvfb-run -a python tools/measure_hidden.py --seconds 60` starts the app on made-up data in a temp folder (home, data
dir, config, a busy vault, 8 Claude transcripts), hides it the way Minimize does and prints RSS, read and write
syscall rates, file growth and vault note opens per second. `--visible` keeps the Dungeon shown. Linux only.
`xvfb-run -a python tools/shot_resource_safety.py <dir>` writes the close picker, the Settings rows and the tray badges.
