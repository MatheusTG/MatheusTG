import os
from pathlib import Path

import psycopg
import pytest
from psycopg.conninfo import make_conninfo

from pieces import PIECES, Piece, Text

SCHEMA = Path(__file__).parent.parent / "schema.sql"


def draw_card(theme, phone, color, phrase):
    return f"<svg>{theme}{' phone' if phone else ''} {color} {phrase}</svg>"


@pytest.fixture(autouse=True)
def card(monkeypatch):
    options = {"color": Text("blue", 10), "phrase": Text("Hello", 20)}
    monkeypatch.setitem(PIECES, "card", Piece(draw_card, options))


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
