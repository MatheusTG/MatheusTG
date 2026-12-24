import pieces
from drawings.svg import COLORS
from web import Handler, now


class handler(Handler):  # Vercel looks for this name
    def do_GET(self):
        theme = self.query.get("theme")
        if self.slot is None or theme not in COLORS:
            self.send_error(404)
            return
        phone = self.query.get("phone") == "1"
        shown = self.on_air()
        left = shown.seconds_left(now())
        places = self.places(shown.items, self.slot)
        svg = pieces.render(shown.items, self.slot, theme, phone, shown.author, left, places)
        self.reply(200, svg.encode(), [("Content-Type", "image/svg+xml; charset=utf-8")])
