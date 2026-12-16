"""CHAT-INDEX.1: the task chat's context, found by itself per message (docs/chat-index.md). Pure Python, no Tk.

``index`` keeps a per-project SQLite FTS5 index of the room folders (fallback: plain name and text search);
``retriever`` builds what a message would carry; ``rooms`` maps an app room to both, behind ``chat.index``.
CHAT-BUBBLES.2: ``store`` (``ChatStore``) reads and appends the chat; ``view_model`` turns it into JSON events.
CHAT-COMPOSER.3: ``composer`` is the composer's key rule; ``using`` is what a sent message carried, for the line.
"""
