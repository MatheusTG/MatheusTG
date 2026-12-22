import storage
from web import Handler, connect, now


class handler(Handler):
    def do_GET(self):
        """Vercel calls this once a day, and it does no harm if someone else does too."""
        with connect() as db:
            storage.forget_senders(db, now())
        self.reply(204)
