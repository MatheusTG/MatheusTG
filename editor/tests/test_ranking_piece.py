import json
from datetime import UTC, datetime, timedelta
from io import BytesIO

import pytest
from client import ask

import game
import pieces
import storage
from api import preview, slot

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


TOLD = {
    "all": [{"place": 1, "name": "ana", "score": 900}, {"place": 2, "name": "bia", "score": 500}],
    "week": [{"place": 1, "name": "bia", "score": 500}],
}


@pytest.fixture
def site(monkeypatch):
    """The site of the game, which a test can change or turn off, and how many times it was asked."""
    site = {"told": TOLD, "asked": 0}

    def answer(url, timeout):
        site["asked"] += 1
        if site["told"] is None:
            raise TimeoutError
        return BytesIO(json.dumps(site["told"]).encode())

    monkeypatch.setattr(game, "urlopen", answer)
    return site


@pytest.fixture
def filled(db, site):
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


def test_the_game_is_asked_once_a_minute(db, site):
    for seconds, asked in ((0, 1), (59, 1), (61, 2)):
        assert game.first_places(db, "all", NOW + timedelta(seconds=seconds)) == TOLD["all"]
        assert site["asked"] == asked


@pytest.mark.parametrize("told", [None, {}, [], "off", {"all": [{"place": 1, "name": "<b>", "score": 1}], "week": []}])
def test_without_the_game_the_last_places_stay(db, site, told):
    site["told"] = told
    assert game.first_places(db, "all", NOW) == []
    site["told"] = TOLD
    assert game.first_places(db, "all", NOW + timedelta(minutes=2)) == TOLD["all"]
    site["told"] = told
    assert game.first_places(db, "all", NOW + timedelta(minutes=4)) == TOLD["all"]
    assert game.first_places(db, "week", NOW + timedelta(minutes=6)) == TOLD["week"]
