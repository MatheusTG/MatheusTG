import os
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qsl, urlsplit

import psycopg

import pieces
import storage


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"])


class Handler(BaseHTTPRequestHandler):
    @property
    def query(self):
        return dict(parse_qsl(urlsplit(self.path).query))

    @property
    def slot(self):
        """The slot in the address, or None if there is no such slot."""
        number = self.query.get("n")
        return int(number) if number in map(str, range(1, pieces.SLOTS + 1)) else None

    def on_air(self):
        with connect() as db:
            return storage.on_air(db, datetime.now(UTC))

    def reply(self, status, body=b"", headers=()):
        self.send_response(status)
        # GitHub's image proxy only asks for a new copy when it sees these
        self.send_header("Cache-Control", "max-age=0, no-cache, no-store, must-revalidate")
        for name, value in headers:
            self.send_header(name, value)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
