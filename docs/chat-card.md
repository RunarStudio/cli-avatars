# The dark task card (CHAT-CARD.5)

Fifth step of the task chat redesign: a task chat is one dark card, nothing pinned before is lost, and a board card
gets a room folder like a vault room. On while either redesign flag is on (`chat.bubbles` or `chat.index`,
Settings › Chat). Both flags off, everything below is dev's.

## The card

With a CLI picked in a task chat (a board card's chat or a vault task room), the chat becomes the card:

- **The plate** (`task_card.py`, drawn by `card_art.py`): the crest, the task's title in pixel gold (bundled
  Atkinson Hyperlegible Bold, no smoothing, doubled; two lines at most), *where we are* (the card's summary), the
  project and topic, the state tag (todo, doing, review, done, blocked) and the CLI chip, `Claude · plan ▾`.
- **The chip's menu** holds what the Run, session and copy rows held: the CLIs, the mode, the folder, New session,
  Stop, Ask a bot, What would be sent and Copy context. Each entry is the hidden button's own label, state and
  command, so a CLI still starts only on Enter or Send. Picking Inbox leaves the card and the rows come back.
- **Under it**: the bubbles (CHAT-BUBBLES.2), the «using» line (CHAT-COMPOSER.3), the composer, and the room panel
  with ROOM FILES, ROOM INDEX and DROP FILES (CHAT-ATTACH.4); narrow, **Files** sits on the plate.
- The centre takes the dungeon colours (`dark_skin.py`: colour maps, no new widgets, put back when the card closes).
  The room pin and the task block over the transcript are gone: the plate says where the task stands.

In the Dungeon's Tasks tab the card's sheet (fields, checklist, chats, history) is drawn in the same dark colours,
in place of the parchment.

## Old pins become pinned notes

The context pack (CONTEXT-PACKS) no longer shows with a flag on: no pack slip on the sheet, no satchel on the room
pin or a chat row, no pack over the transcript. Its pins are not lost: on every build each pin a card kept in
`packs.json` enters the project index as a document `@<room>/pinned/<part>/<key>` of kind `pinned`
(`chat_context/pinned.py`), with its text and pin time.

- `packs.json` is only read, never changed: with the flags off the pack is as it was.
- The same pins give the same documents: a second build changes nothing. A pin dropped since leaves the index.
- A pinned note weighs 2.0 (a decision 1.3, a note 1.2) and never ages, so it rides ahead of equal plain notes.
- The «using» detail names it `pinned note · <part>`; the line says `pinned notes`.

## A board card's room folder

A board card that is not a vault note gets the same layout as a vault room, in the app data dir:

```
card_rooms/<project>/tasks/card-<id8>/
  TASK.md     the card: title, status, checklist, description (rewritten when the card changes)
  chat.md     a starter; the card's chat stays in its channel
  tools.md    a starter, then yours
  resources/  attached files
```

It is made when the card's first file is attached, never on load: until then the room panel lists nothing and a
board loads exactly as before. The project index finds it like a vault room, so its files are indexed and ride
the next send. A card whose note is in the vault keeps the note's folder. No symlink is followed.

## Not in this step

Opening the chat from the map's room (left out by the spec); increments 6–8.
