from datetime import UTC, datetime, timedelta

import pytest
from client import ask

import pieces
import ranking
import storage
from api import preview, slot
from players import Player

NOW = datetime.now(UTC)


def rows(count):
    return [{"place": i + 1, "name": f"player-{i + 1}", "score": 9000 - i} for i in range(count)]


@pytest.mark.parametrize("name", pieces.PIECES["ranking"].designs)
@pytest.mark.parametrize("count", [0, 1, 3, 5, 10])
def test_only_the_first_five(name, count):
    items = {"order": ["ranking"], "ranking.design": name}
    for phone in (False, True):
        svg = pieces.render(items, 1, "dark", phone, places=rows(count)).split("</title>")[1]
        assert [f"player-{i}<" in svg or f"player-{i} " in svg for i in range(1, 11)] == [
            i <= min(count, 5) for i in range(1, 11)
        ]
        assert ("This place is yours" in svg) == (count < (3 if name == "podium" else 5))


@pytest.fixture
def filled(db):
    for account, name, score, age in ((1, "ana", 900, 8), (2, "bia", 500, 0)):
        db.execute(
            "insert into players (account, name, sent_at) values (%s, %s, %s)", [account, name, NOW]
        )
        result = {"score": score, "seconds": 60, "level": 3, "cleaned": 9}
        ranking.save(db, Player(account, name), account, result, NOW - timedelta(days=age))
    storage.save_items(db, {"order": ["card", "ranking"]})
    db.commit()
    return db


def test_the_profile_shows_who_is_in_the_ranking(serve, filled):
    url = serve(slot.handler) + "/?theme=dark&n=2"
    svg = ask(url)[1]
    assert "1. ana 900, 2. bia 500" in svg
    storage.save_items(filled, {"ranking.period": "week"})
    filled.commit()
    svg = ask(url)[1]
    assert "1. bia 500" in svg and "ana" not in svg.split("</title>")[0]


def test_the_editor_draws_it_with_the_real_places(serve, filled):
    body = {"items": {"order": ["ranking"]}, "theme": "light", "phone": True, "author": ""}
    assert "1. ana 900" in ask(serve(preview.handler) + "/", "POST", body)[1]
