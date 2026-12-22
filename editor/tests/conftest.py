import os
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

import psycopg
import pytest
from psycopg.conninfo import make_conninfo

from pieces import PIECES, Design, Piece, Text

SCHEMA = Path(__file__).parent.parent / "schema.sql"


def draw_card(theme, phone, color, phrase):
    return f"<svg>{theme}{' phone' if phone else ''} {color} {phrase}</svg>"


def draw_plain_card(theme, phone, phrase):
    return f"<svg>plain {phrase}</svg>"


@pytest.fixture(autouse=True)
def card(monkeypatch):
    options = {"color": Text("blue", 10), "phrase": Text("Hello", 20)}
    designs = {"full": Design(draw_card), "plain": Design(draw_plain_card, hides=("color",))}
    monkeypatch.setitem(PIECES, "card", Piece("Cards", designs, options))


@pytest.fixture
def database_url():
    url = os.environ["TEST_DATABASE_URL"]
    with psycopg.connect(url, autocommit=True) as admin:
        admin.execute("drop schema if exists editor_test cascade")
        admin.execute("create schema editor_test")
        yield make_conninfo(url, options="-c search_path=editor_test")
        admin.execute("drop schema editor_test cascade")


@pytest.fixture
def db(database_url):
    with psycopg.connect(database_url) as connection:
        connection.execute(SCHEMA.read_text())
        yield connection


@pytest.fixture
def serve(database_url, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", database_url)
    monkeypatch.setenv("VISITOR_KEY", "visitor key")
    monkeypatch.setenv("SESSION_KEY", "session key")
    servers = []

    def start(handler):
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        servers.append(server)
        Thread(target=server.serve_forever, args=[0.01]).start()
        return f"http://127.0.0.1:{server.server_port}"

    yield start
    for server in servers:
        server.shutdown()
        server.server_close()
