import pieces
from web import Handler


class handler(Handler):
    def do_GET(self):
        if self.slot is None:
            self.send_error(404)
            return
        link = pieces.link(self.on_air().items, self.slot)
        self.reply(302, headers=[("Location", link)])
