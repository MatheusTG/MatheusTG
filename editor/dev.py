"""Runs the whole editor on this computer: python dev.py"""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from api import clean, edit, link, login, logout, owned, owner, preview, readme, scores, slot

ROUTES = {
    f"/api/{module.__name__.removeprefix('api.')}": module.handler
    for module in (
        clean, edit, link, login, logout, owned, owner, preview, readme, scores, slot,
    )
}


class handler(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=Path(__file__).parent / "public")

    def do_GET(self):
        if not self.hand_over("do_GET"):
            super().do_GET()

    def do_POST(self):
        if not self.hand_over("do_POST"):
            self.send_error(404)

    def hand_over(self, method):
        route = ROUTES.get(urlsplit(self.path).path)
        if route:
            self.__class__ = route  # each file in api/ is a server of its own on Vercel
            getattr(self, method)()
        return route is not None


if __name__ == "__main__":
    print("http://localhost:8000")
    ThreadingHTTPServer(("127.0.0.1", 8000), handler).serve_forever()
