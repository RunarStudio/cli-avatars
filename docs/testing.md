# Testing

One command, from the clone, under a display (on Linux without one: `xvfb-run -a`):

```bat
python tools/run_tests.py
python tools/run_tests.py --slow
```

It runs the unittest suite, `overlay.py --selftest` and `overlay.py --bootcheck-only`, prints each step's output,
then one summary line (`tests ok (… run, 0 failed, 0 errors, … skipped) · selftest ok · bootcheck ok`). Exit 0 when
every step passed, 1 otherwise. Tests never import tkinter in-process: Tk checks run as child probes.

## Quick and slow

| Run | What | Bars | When |
|-----|------|------|------|
| quick (default) | the whole suite; the vault limits on preset `small` | counts: files read, bytes, characters, lines. They do not fail on a busy PC | every change |
| slow (`--slow`, or `CLI_AVATARS_SLOW=1`) | the quick run, plus the wall-clock limits on preset `busy` and a full year of memory | best of 3, wide margins | nightly or before a release |

Without the flag the slow tests show as skipped (`slow set: python tools/run_tests.py --slow`).

Fixtures are made up and seeded: `python tools/make_vault.py --preset small|busy --seed 7 <folder>` writes only under
the system temp folder (`small`: 3 projects, 12 tasks, 20 notes; `busy`: 5 projects, 100 tasks, 1,000 notes; dates in
2031). No test starts a real Claude or Grok, opens the network, or touches your data.

## The vault limits (SECOND-BRAIN.1 phase 8)

`tests/test_vault_limits.py` (L1–L4, L6) and `tests/test_vault_two_writers.py` (L5).

| Limit | Guards | Quick bar | Slow bar |
|-------|--------|-----------|----------|
| L1 busy vault | opening a big vault stays cheap | the Atelier context reads at most the 4 KB head of each task note, no note whole; an idle watcher pass is 1 stat per file and 0 reads; the context stays ≤ its cap with 160+ tasks | `busy`: open < 2 s, idle pass < 200 ms |
| L2 long chats and logs | big files are read from the end | a 50,000-line chat shows its last 20 entries from ≤ 64 KB; the Log tab reads one month file (30 × 1,000 lines) from ≤ 64 KB; prune removes only month files older than `log.keep_days` | — |
| L3 broken files | one bad file never breaks the rest | bad frontmatter, 0 bytes, binary, 5 MB, accented names and a sync conflict copy: the rest loads, `vault_notes` fails with `2 unreadable, 1 conflict copies`, 0 files rewritten; the folder vanishing while open: `vault_root` fails with `vault folder missing`, no crash, and nothing recreates the folder | — |
| L4 no network, no CLI | everything but the chat works offline; a failed send is visible | with every socket failing: context, board edits, the memory job and the self-check work (only `chat_backends` fails); an Atelier send whose CLI is missing, exits 1 or hangs ends as one `App` line in the journal and one `error` line in the log, the hang at the runner's timeout; `launch_cli` returns at once | — |
| L5 two writers | the app twice, or two PCs on a synced folder | the 2nd start on one PC hands over to the 1st; two stores on one folder: the late writer gets `changed`, 0 lost updates; one log file per PC; only the keeper PC folds | — |
| L6 memory job, a year | the memory job stays safe as it grows | 52 weekly reviews, 200 lines, 20 themes: a 2nd run changes 0 bytes, undo (one theme, then all) is byte-identical, the block ≤ 1,500 characters, a failure injected at each step leaves the vault byte-identical | 2,000 lines, 200 themes: run < 30 s, 2nd run changes 0 bytes |

## Boot check on open

The app's own check on open is not the unit suite: see `docs/bootcheck.md`. It runs read-only checks off the Tk
thread with a 5 s hard cap (`tests/test_boot_budget.py`: a hung check ends as `timeout` at the cap, and the window
keeps drawing meanwhile). Turn it off with Settings → Display → Boot check, or `desktop.bootcheck: false`.
