import pieces
import storage
from web import Handler, connect, now


class handler(Handler):
    def do_GET(self):
        """What anyone needs to open the editor."""
        with connect() as db:
            shown = storage.on_air(db, now())
            settings = storage.read_settings(db)
        self.reply_json(200, {
            "items": shown.items,
            "author": shown.author,
            "edit": shown.edit,
            "until": shown.until and shown.until.isoformat(),
            "visitors": settings.visitors,
            "minutes": settings.duration.total_seconds() / 60,
            "access": {item: settings.access_to(item) for item in pieces.item_names()},
            "pieces": pieces.catalog(),
            "slots": pieces.SLOTS,
            "owner": self.is_owner,
        })
