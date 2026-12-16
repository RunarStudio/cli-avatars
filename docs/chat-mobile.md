# The task chat on the phone (CHAT-MOBILE.7)

Seventh step of the task chat redesign: a task chat opens on the phone as its own page, in the desktop card's dark
dungeon colours. On while `chat.bubbles` is on (Settings › Chat); off, `/chat` and `/api/taskchat/…` answer 404 and
the phone is dev's.

## Opening it

In the phone view, open a task chat as before; the chat bar shows **⤢ Page**, which opens `/chat?room=<room>`.
The page needs the same pairing cookie as every phone route.

## What it shows

- **The plate**: the crest, the task's title in gold, *where we are* (the summary), the state and the CLI of the last
  reply, and a live light for the SSE channel.
- **The bubbles**: `ChatViewModel` events (`webui/chat_page.py` reads the chat with the desktop's own `store_for`):
  your messages right in maroon and gold, each CLI left in dark grey with its colour, a pixel portrait and the time;
  attachments as «saved in resources/» cards. **Earlier messages** loads 40 more (up to 400).
- **Live**: on every SSE `change` the page refetches and turns the difference into `delta` and `done` events, so the
  running reply grows in place (new text glows gold, then dries) under a writing quill, and settles when it ends.
- **«using: …»**: what the last send from the phone carried, one line; a tap opens the read-only detail (source,
  kind, matched terms, size, the thread digest, total against the budget). Shown while `chat.index` is on.
- **The composer**: Send (and Enter with a keyboard; Shift+Enter is a new line). A CLI starts only on that send.

## Sending

Send is the phone's existing `POST /api/chat/<room>`: pairing, CSRF header, JSON body under the cap, the rate limit
and `web.allow_writes` (off: the page reads, the composer says sending is off, a send is refused). With `chat.index`
on, the send carries what the desktop Enter carries: the retriever's block (only this session's delta) in place of
the pack, the digest rule; once the CLI starts its pieces join the sent set, and an ok turn's `TASK digest:` line
becomes the room's latest digest.

## Safety

Every text the page gets is redacted (`redaction.redact`) and its absolute and home paths hashed (`@external/…`);
the page sets it with `textContent` only (no HTML from chat), under the server's CSP (`script-src 'self'`).
Nothing on the page names a folder, a binary or a flag.
