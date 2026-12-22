import os
from pathlib import Path

import psycopg
import pytest
from psycopg.conninfo import make_conninfo

SCHEMA = Path(__file__).parent.parent / "schema.sql"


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
