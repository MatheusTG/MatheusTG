from datetime import datetime

import pieces
from drawings.svg import COLORS
from web import Handler, now


class handler(Handler):
    def post(self, body):
        """Draws the first piece of a draft that nobody published."""
        match body:
            case {
                "items": dict(items),
                "theme": str(theme),
                "phone": bool(phone),
                "author": str(author),
            } if theme in COLORS:
                pieces.check(items)
                until = body.get("until")
                left = until and (datetime.fromisoformat(until) - now()).total_seconds()
                places = self.places(items, 1)
                svg = pieces.render(items, 1, theme, phone, author, left, places)
                self.reply(200, svg.encode(), [("Content-Type", "image/svg+xml; charset=utf-8")])
            case _:
                raise ValueError("unknown preview")
