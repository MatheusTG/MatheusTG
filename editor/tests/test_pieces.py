import pytest

import pieces
import storage
from drawings.svg import EMPTY
from rules import EditRefused


def test_each_slot_draws_the_piece_in_its_position():
    items = {"order": ["card", "card"], "card.color": "green"}
    assert pieces.render(items, 1, "dark") == "<svg>dark green Hello</svg>"
    assert pieces.render(items, 2, "light") == "<svg>light green Hello</svg>"


@pytest.mark.parametrize("items", [{}, {"order": []}, {"order": ["card"]}])
def test_slot_without_a_piece_is_invisible(items):
    assert pieces.render(items, 2, "dark") == EMPTY


def test_designs_share_the_texts():
    items = {"order": ["card"], "card.color": "green", "card.phrase": "Hi", "card.design": "plain"}
    assert pieces.render(items, 1, "dark") == "<svg>plain Hi</svg>"
    assert pieces.render(items | {"card.design": "full"}, 1, "dark") == "<svg>dark green Hi</svg>"


def test_a_design_that_was_deleted_becomes_the_default():
    items = {"order": ["card"], "card.design": "deleted"}
    assert pieces.render(items, 1, "dark") == "<svg>dark blue Hello</svg>"


@pytest.mark.parametrize(
    "items",
    [
        {"order": ["card"] * 16},
        {"card.design": "plain"},
        {"order": []},
        {"card.color": "", "card.phrase": "Olá, 你好 <b>"},
        {"card.link": "https://example.com/a?b=c#d", "signature.link": "https://example.com"},
        {"card.link": "mailto:first.last+tag@example.com"},
    ],
)
def test_accepts_known_items(items):
    pieces.check(items)


@pytest.mark.parametrize(
    "items",
    [
        {"order": ["card"] * 17},
        {"order": ["unknown"]},
        {"order": [["card"]]},
        {"order": "card"},
        {"card": "x"},
        {"card.size": "x"},
        {"unknown.color": "x"},
        {"card.color": 1},
        {"card.design": "unknown"},
        {"card.design": ["plain"]},
        {"card.color": "a" * 11},
        {"card.phrase": "two\nlines"},
        {"card.phrase": "\x00"},
        {"card.color": "green", "card.size": "x"},
        {"card.link": "http://example.com"},
        {"card.link": "javascript:alert(1)"},
        {"card.link": "https://"},
        {"card.link": "mailto:a@example.com?bcc=b@example.com"},
        {"card.link": "https://user@example.com"},
        {"card.link": "https://example.com/\r\nSet-Cookie: a"},
        {"card.link": "https://example.com/" + "a" * 300},
    ],
)
def test_refuses_what_it_can_not_draw(items):
    with pytest.raises(EditRefused):
        pieces.check(items)


def test_owner_can_not_save_an_invalid_item(db):
    with pytest.raises(EditRefused):
        storage.save_items(db, {"card.size": "x"})
