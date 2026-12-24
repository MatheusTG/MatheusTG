import hashlib
import hmac
import ipaddress
import json
import os
from datetime import UTC, datetime
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qsl, urlsplit

import psycopg

import pieces
import ranking
import session
import storage
from rules import EditRefused

MAX_BODY = 64 * 1024


def now():
    return datetime.now(UTC)


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"])


def cookie(name, value, seconds):
    return f"{name}={value}; Max-Age={seconds}; Path=/; HttpOnly; Secure; SameSite=Lax"


class Handler(BaseHTTPRequestHandler):
    max_body = MAX_BODY

    @property
    def query(self):
        return dict(parse_qsl(urlsplit(self.path).query))

    @property
    def slot(self):
        """The slot in the address, or None if there is no such slot."""
        number = self.query.get("n")
        return int(number) if number in map(str, range(1, pieces.SLOTS + 1)) else None

    @property
    def visitor(self):
        """A code for the visitor's address, which can't be turned back into it without the key."""
        # Vercel sets this header itself, so visitors can't fake it
        address = ipaddress.ip_address(self.headers.get("x-real-ip", self.client_address[0]))
        # one IPv6 connection usually has a whole /64 to choose from
        network = address if address.version == 4 else ipaddress.ip_network((address, 64), False)
        key = os.environ["VISITOR_KEY"].encode()
        return hmac.new(key, str(network).encode(), hashlib.sha256).hexdigest()

    @property
    def cookies(self):
        cookies = SimpleCookie(self.headers.get("Cookie"))
        return {name: morsel.value for name, morsel in cookies.items()}

    @property
    def is_owner(self):
        return "session" in self.cookies and session.is_valid(self.cookies["session"], now())

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", 0))
            if size > self.max_body:
                raise ValueError("the request is too big")
            self.post(json.loads(self.rfile.read(size)))
        except EditRefused as refusal:
            self.reply_json(403, {"error": str(refusal)})
        except ValueError:
            self.reply_json(400, {"error": "invalid request"})

    def places(self, items, slot):
        """The first places of the game, if the piece in this slot shows them."""
        period = pieces.ranking_period(items, slot)
        if period is None:
            return []
        with connect() as db:
            return ranking.best(db, week=ranking.week_of(now()) if period == "week" else None)

    def on_air(self):
        with connect() as db:
            return storage.on_air(db, now())

    def reply(self, status, body=b"", headers=()):
        self.send_response(status)
        # GitHub's image proxy only asks for a new copy when it sees these
        self.send_header("Cache-Control", "max-age=0, no-cache, no-store, must-revalidate")
        for name, value in headers:
            self.send_header(name, value)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def redirect(self, address, cookie=None):
        headers = [("Location", address)]
        if cookie:
            headers.append(("Set-Cookie", cookie))
        self.reply(302, headers=headers)

    def reply_json(self, status, content):
        body = json.dumps(content, ensure_ascii=False).encode()
        self.reply(status, body, [("Content-Type", "application/json; charset=utf-8")])
