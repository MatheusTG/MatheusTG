from datetime import timedelta

import pieces
import storage
from rules import Access, EditRefused
from web import Handler, connect, now


def apply(db, change):
    match change:
        case {"items": dict(items)}:
            storage.save_items(db, items)
            storage.take_down(db, items, now())
        case {"access": dict(access)} if access.keys() <= set(pieces.item_names()):
            for item, level in access.items():
                storage.set_access(db, item, Access(level))
        case {"visitors": bool(allowed)}:
            storage.set_visitors(db, allowed)
        case {"minutes": int(minutes)} if 0 < minutes <= 365 * 24 * 60:
            storage.set_duration(db, timedelta(minutes=minutes))
        case {"hourly_limit": int(limit)} if 0 < limit <= 1000:
            storage.set_hourly_limit(db, limit)
        case {"blocked_words": [*words]} if all(isinstance(word, str) for word in words):
            storage.set_blocked_words(db, words)
        case {"approve": int(edit)}:
            storage.approve(db, edit, now())
        case {"remove": int(edit)}:
            storage.remove(db, edit)
        case _:
            raise ValueError("unknown change")


def describe(edit):
    shown = ("id", "status", "changes", "author", "show_author", "message")
    return {name: edit[name] for name in shown} | {"sent_at": edit["sent_at"].isoformat()}


class handler(Handler):
    def do_GET(self):
        if not self.is_owner:
            self.reply_json(403, {"error": "only the owner can see this"})
            return
        with connect() as db:
            settings = storage.read_settings(db)
            self.reply_json(200, {
                "profile": storage.read_profile(db),
                "hourly_limit": settings.hourly_limit,
                "blocked_words": settings.blocked_words,
                "edits": [describe(edit) for edit in storage.history(db)],
            })

    def post(self, body):
        if not self.is_owner:
            raise EditRefused("only the owner can do this")
        with connect() as db:
            apply(db, body)
        self.reply(204)
