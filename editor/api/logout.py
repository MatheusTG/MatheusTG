from web import Handler, cookie


class handler(Handler):
    def do_GET(self):
        self.redirect("/", cookie("session", "", 0))
