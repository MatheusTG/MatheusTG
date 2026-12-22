from datetime import UTC, datetime
from http.server import ThreadingHTTPServer
from threading import Thread
from urllib.error import HTTPError
from urllib.request import urlopen

import pytest

import storage
from api.slot import handler
from rules import Access
from svg import EMPTY


@pytest.fixture
def slot_url(db, database_url, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", database_url)
    storage.save_items(db, {"order": ["card"]})
    db.commit()
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, args=[0.01]).start()
        yield f"http://127.0.0.1:{server.server_port}/api/slot"
        server.shutdown()


def fetch(url):
    with urlopen(url) as response:
        return response.read().decode(), response.headers


def test_serves_an_svg_that_is_never_cached(slot_url):
    svg, headers = fetch(f"{slot_url}?n=1&theme=dark")
    assert svg == "<svg>dark blue Hello</svg>"
    assert headers["Content-Type"] == "image/svg+xml; charset=utf-8"
    assert "no-store" in headers["Cache-Control"]


def test_phone_gets_its_own_version(slot_url):
    assert fetch(f"{slot_url}?n=1&theme=dark&phone=1")[0] == "<svg>dark phone blue Hello</svg>"


def test_empty_slot_is_an_invisible_image(slot_url):
    svg, headers = fetch(f"{slot_url}?n=12&theme=light")
    assert svg == EMPTY
    assert "no-store" in headers["Cache-Control"]


def test_visitor_edit_shows_on_the_next_request(slot_url, db):
    storage.set_visitors(db, True)
    storage.set_access(db, "card.color", Access.FREE)
    storage.submit(db, {"card.color": "green"}, datetime.now(UTC), "visitor")
    db.commit()
    assert fetch(f"{slot_url}?n=1&theme=dark")[0] == "<svg>dark green Hello</svg>"


@pytest.mark.parametrize(
    "query", ["", "?n=0&theme=dark", "?n=13&theme=dark", "?n=x&theme=dark", "?n=1&theme=blue"]
)
def test_unknown_address_is_not_found(slot_url, query):
    with pytest.raises(HTTPError, match="404"):
        fetch(slot_url + query)
