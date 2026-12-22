import os
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qsl, urlsplit

import psycopg

import pieces
import storage
from svg import COLORS


class handler(BaseHTTPRequestHandler):  # Vercel looks for this name
    def do_GET(self):
        query = dict(parse_qsl(urlsplit(self.path).query))
        slot, theme = query.get("n"), query.get("theme")
        if slot not in map(str, range(1, pieces.SLOTS + 1)) or theme not in COLORS:
            self.send_error(404)
            return
        with psycopg.connect(os.environ["DATABASE_URL"]) as db:
            shown = storage.on_air(db, datetime.now(UTC))
        svg = pieces.render(shown.items, int(slot), theme, query.get("phone") == "1").encode()
        self.send_response(200)
        self.send_header("Content-Type", "image/svg+xml; charset=utf-8")
        # GitHub's image proxy only asks for a new copy when it sees these
        self.send_header("Cache-Control", "max-age=0, no-cache, no-store, must-revalidate")
        self.end_headers()
        self.wfile.write(svg)
