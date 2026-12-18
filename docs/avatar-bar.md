# Avatar bar (AVATAR-BAR)

A floating bubble on the Dungeon floor to find any active avatar in one hover and one click:

- **Folded.** A small glass-and-gold orb on one side of the floor with the count of active avatars; an amber gem
  when one of them needs you.
- **Open.** The pointer over it opens it along its side (eased, a soft glass `bubble` cue) into one round portrait per
  active avatar, clones included: the avatar's own head from its sprite, ringed in its state's colour (gold under
  the pointer, a glint on clones). The ones that need you come first, then the working ones. A parchment tip names
  it, its task (else its room) and its state. Leaving folds it.
- **Click.** A click on a portrait glides the camera into that avatar's room (the room it walks to, else the one
  under its feet, else its home room), zooming in from the whole map, and lights the room (`dungeon_nav.jump`, the
  room glow; the `whoosh` cue).
- **Side.** Settings › Display › Avatar bar: Right (default), Left, Top or Bottom; saved as `ui.avatar_bar` in
  `config.json`.
- **Active.** Every live CLI session, and the bots and cast that work, wait on you or hold a task; idle bots and the
  idle base cast stay out.

Rules in `cli_avatars/app/avatar_bar.py` (no Tk), art in `avatar_bar_art.py` (drawn in code), canvas, hover, clicks
and the Settings row in `avatar_bar_view.py`.

Cost: each image (plate per open step, portrait per skin, state and light, tip) is made once and kept; an idle frame
writes nothing to the canvas. Measured on Linux/Xvfb, about 0.1 ms per frame.
