import pytest
from client import ask

import api.edit
import api.readme
import storage
from rules import Access


@pytest.fixture
def urls(db, serve):
    storage.save_items(db, {"order": ["card"], "card.color": "blue"})
    storage.set_access(db, "card.color", Access.FREE)
    storage.set_access(db, "card.phrase", Access.REVIEW)
    storage.set_visitors(db, True)
    db.commit()
    return {
        name: f"{serve(module.handler)}/api/{name}"
        for name, module in {"edit": api.edit, "readme": api.readme}.items()
    }


def edit(changes, author="", show_author=False, message=""):
    return {
        "changes": changes, "author": author, "show_author": show_author, "message": message,
    }


def test_editor_opens_with_what_is_on_air(urls):
    ask(urls["edit"], "POST", edit({"card.color": "green"}, "Ana", True))
    status, readme = ask(urls["readme"])
    assert status == 200
    assert readme["items"] == {"order": ["card"], "card.color": "green"}
    assert readme["author"] == "Ana"
    assert readme["minutes"] == 60
    assert readme["access"]["card.phrase"] == "review"
    assert readme["access"]["order"] == "blocked"
    assert readme["pieces"]["card"]["color"] == {"default": "blue", "limit": 10}


def test_public_answer_hides_names_and_messages(urls):
    ask(urls["edit"], "POST", edit({"card.color": "green"}, "Hidden", False, "Private"))
    readme = str(ask(urls["readme"])[1])
    assert "Hidden" not in readme
    assert "Private" not in readme


def test_visitor_is_told_if_the_edit_waits(urls):
    assert ask(urls["edit"], "POST", edit({"card.color": "green"})) == (201, {"status": "live"})
    assert ask(urls["edit"], "POST", edit({"card.phrase": "Hi"})) == (201, {"status": "pending"})


def test_refusal_says_why(urls):
    assert ask(urls["edit"], "POST", edit({"order": []})) == (
        403, {"error": "this item is blocked"},
    )


@pytest.mark.parametrize("body", [None, [], {}, {"changes": {}}, edit("x"), edit({}, author=1)])
def test_malformed_edit(urls, body):
    assert ask(urls["edit"], "POST", body)[0] == 400


def test_oversized_edit(urls):
    assert ask(urls["edit"], "POST", edit({"card.color": "a" * 70_000}))[0] == 400


def test_limit_follows_the_connection(urls):
    def send(address):
        return ask(urls["edit"], "POST", edit({"card.color": "red"}), x_real_ip=address)[0]

    assert [send("203.0.113.1") for _ in range(6)] == [201] * 5 + [403]
    assert send("203.0.113.2") == 201
    assert [send(f"2001:db8:0:1::{i}") for i in range(1, 7)] == [201] * 5 + [403]
    assert send("2001:db8:0:2::1") == 201


def test_visitor_address_is_never_stored(urls, db):
    ask(urls["edit"], "POST", edit({"card.color": "red"}), x_real_ip="203.0.113.1")
    assert "203.0.113.1" not in str(storage.history(db))
