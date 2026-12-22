from http.client import HTTPConnection

import pytest

import storage
from api.link import handler


@pytest.fixture
def follow(db, serve):
    storage.save_items(db, {"order": ["banner", "card"], "card.link": "https://example.com/me"})
    db.commit()
    address = serve(handler).removeprefix("http://")

    def get(slot):
        connection = HTTPConnection(address)
        connection.request("GET", f"/api/link?n={slot}")
        response = connection.getresponse()
        connection.close()
        return response.status, response.getheader("Location")

    return get


def test_goes_to_the_link_of_the_piece(follow):
    assert follow(2) == (302, "https://example.com/me")


@pytest.mark.parametrize("slot", [1, 12])
def test_goes_to_the_profile_when_there_is_no_link(follow, slot):
    assert follow(slot) == (302, "https://github.com/MatheusTG")


def test_a_cleared_link_goes_to_the_profile(follow, db):
    storage.save_items(db, {"card.link": ""})
    db.commit()
    assert follow(2) == (302, "https://github.com/MatheusTG")


def test_unknown_slot_is_not_found(follow):
    assert follow(13) == (404, None)
