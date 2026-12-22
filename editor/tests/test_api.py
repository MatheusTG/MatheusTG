import pytest
from client import ask

import api.edit
import api.owner
import api.readme
import storage
from rules import Access

OWNER = {"Authorization": "Bearer owner key"}


@pytest.fixture
def urls(db, serve):
    storage.save_items(db, {"order": ["card"], "card.color": "blue"})
    storage.set_access(db, "card.color", Access.FREE)
    storage.set_access(db, "card.phrase", Access.REVIEW)
    storage.set_visitors(db, True)
    db.commit()
    return {
        name: f"{serve(module.handler)}/api/{name}"
        for name, module in {"edit": api.edit, "owner": api.owner, "readme": api.readme}.items()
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


def test_owner_approves_an_edit(urls):
    ask(urls["edit"], "POST", edit({"card.phrase": "Hi"}, message="Hello there"))
    _, answer = ask(urls["owner"], **OWNER)
    waiting = answer["edits"][0]
    assert (waiting["status"], waiting["message"]) == ("pending", "Hello there")
    assert "sender" not in waiting
    assert ask(urls["owner"], "POST", {"approve": waiting["id"]}, **OWNER)[0] == 204
    assert ask(urls["readme"])[1]["items"]["card.phrase"] == "Hi"
    ask(urls["owner"], "POST", {"remove": waiting["id"]}, **OWNER)
    assert "card.phrase" not in ask(urls["readme"])[1]["items"]


def test_owner_changes_the_profile_and_the_settings(urls):
    for change in (
        {"items": {"order": ["card", "card"]}},
        {"access": {"order": "free", "card.link": "review"}},
        {"minutes": 90},
        {"hourly_limit": 2},
        {"blocked_words": ["Rude"]},
        {"visitors": False},
    ):
        assert ask(urls["owner"], "POST", change, **OWNER)[0] == 204
    _, readme = ask(urls["readme"])
    _, owner = ask(urls["owner"], **OWNER)
    assert readme["items"]["order"] == owner["profile"]["order"] == ["card", "card"]
    assert (readme["access"]["order"], readme["access"]["card.link"]) == ("free", "review")
    assert (readme["minutes"], readme["visitors"]) == (90, False)
    assert (owner["hourly_limit"], owner["blocked_words"]) == (2, ["rude"])


@pytest.mark.parametrize(
    "change",
    [
        {}, {"unknown": 1}, {"minutes": 0}, {"minutes": "60"}, {"hourly_limit": -1},
        {"access": {"card.color": "open"}}, {"access": {"card.size": "free"}},
        {"blocked_words": [1]}, {"visitors": 1},
    ],
)
def test_malformed_owner_change(urls, change):
    assert ask(urls["owner"], "POST", change, **OWNER)[0] == 400


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer wrong"}])
def test_only_the_owner_gets_in(urls, headers):
    assert ask(urls["owner"], **headers)[0] == 403
    assert ask(urls["owner"], "POST", {"visitors": False}, **headers)[0] == 403
    assert ask(urls["readme"])[1]["visitors"]


@pytest.mark.parametrize("key", [None, ""])
def test_nobody_is_the_owner_without_a_key(urls, monkeypatch, key):
    if key is None:
        monkeypatch.delenv("OWNER_KEY")
    else:
        monkeypatch.setenv("OWNER_KEY", key)
    assert ask(urls["owner"], Authorization="Bearer ")[0] == 403
