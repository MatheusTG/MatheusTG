from datetime import timedelta

import pytest
from client import ask

import api.clean
import api.edit
import api.owner
import api.readme
import session
import storage
from rules import Access
from web import now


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


@pytest.fixture
def owner(urls):
    return {"Cookie": f"session={session.create(now())}"}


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
    assert readme["pieces"]["card"]["options"]["color"] == {"default": "blue", "limit": 10}
    assert readme["pieces"]["card"]["options"]["link"]["default"] == "https://github.com/MatheusTG"


def test_public_answer_hides_names_and_messages(urls):
    ask(urls["edit"], "POST", edit({"card.color": "green"}, "Hidden", False, "Private"))
    readme = str(ask(urls["readme"])[1])
    assert "Hidden" not in readme
    assert "Private" not in readme


def test_visitor_is_told_if_the_edit_waits(urls):
    status, live = ask(urls["edit"], "POST", edit({"card.color": "green"}))
    assert (status, live["status"]) == (201, "live")
    assert ask(urls["readme"])[1]["edit"] == live["id"]
    assert ask(urls["edit"], "POST", edit({"card.phrase": "Hi"}))[1]["status"] == "pending"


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


def test_daily_cleaning_forgets_old_visitors(serve, db):
    storage.set_access(db, "card.color", Access.FREE)
    storage.set_visitors(db, True)
    storage.submit(db, {"card.color": "red"}, now() - timedelta(minutes=61), "old")
    db.commit()
    assert ask(f"{serve(api.clean.handler)}/api/clean")[0] == 204
    assert storage.history(db)[0]["sender"] is None


def test_owner_approves_an_edit(urls, owner):
    ask(urls["edit"], "POST", edit({"card.phrase": "Hi"}, message="Hello there"))
    _, answer = ask(urls["owner"], **owner)
    waiting = answer["edits"][0]
    assert (waiting["status"], waiting["message"]) == ("pending", "Hello there")
    assert "sender" not in waiting
    assert ask(urls["owner"], "POST", {"approve": waiting["id"]}, **owner)[0] == 204
    assert ask(urls["readme"])[1]["items"]["card.phrase"] == "Hi"
    ask(urls["owner"], "POST", {"remove": waiting["id"]}, **owner)
    assert "card.phrase" not in ask(urls["readme"])[1]["items"]


def test_owner_publishes_over_what_a_visitor_changed(urls, owner):
    ask(urls["edit"], "POST", edit({"card.color": "green"}))
    ask(urls["owner"], "POST", {"items": {"card.color": "red"}}, **owner)
    readme = ask(urls["readme"])[1]
    assert (readme["items"]["card.color"], readme["until"]) == ("red", None)
    assert ask(urls["owner"], **owner)[1]["edits"][0]["status"] == "removed"


def test_owner_publishes_beside_what_a_visitor_changed(urls, owner):
    ask(urls["edit"], "POST", edit({"card.color": "green"}))
    ask(urls["owner"], "POST", {"items": {"card.phrase": "Hi"}}, **owner)
    items = ask(urls["readme"])[1]["items"]
    assert (items["card.color"], items["card.phrase"]) == ("green", "Hi")


def test_edits_that_are_over_stay_in_the_history(urls, owner, db):
    storage.submit(db, {"card.color": "green"}, now() - timedelta(hours=2), "old")
    db.commit()
    ask(urls["owner"], "POST", {"items": {"card.color": "red"}}, **owner)
    assert ask(urls["owner"], **owner)[1]["edits"][0]["status"] == "live"


def test_owner_changes_the_profile_and_the_settings(urls, owner):
    for change in (
        {"items": {"order": ["card", "card"]}},
        {"access": {"order": "free", "card.link": "review"}},
        {"minutes": 90},
        {"hourly_limit": 2},
        {"blocked_words": ["Rude"]},
        {"visitors": False},
    ):
        assert ask(urls["owner"], "POST", change, **owner)[0] == 204
    _, readme = ask(urls["readme"])
    _, private = ask(urls["owner"], **owner)
    assert readme["items"]["order"] == private["profile"]["order"] == ["card", "card"]
    assert (readme["access"]["order"], readme["access"]["card.link"]) == ("free", "review")
    assert (readme["minutes"], readme["visitors"]) == (90, False)
    assert (private["hourly_limit"], private["blocked_words"]) == (2, ["rude"])


@pytest.mark.parametrize(
    "change",
    [
        {}, {"unknown": 1}, {"minutes": 0}, {"minutes": "60"}, {"hourly_limit": -1},
        {"access": {"card.color": "open"}}, {"access": {"card.size": "free"}},
        {"blocked_words": [1]}, {"visitors": 1},
    ],
)
def test_malformed_owner_change(urls, owner, change):
    assert ask(urls["owner"], "POST", change, **owner)[0] == 400


def test_only_the_owner_gets_in(urls):
    assert ask(urls["owner"])[0] == 403
    assert ask(urls["owner"], "POST", {"visitors": False})[0] == 403
    assert ask(urls["readme"])[1]["visitors"]


def test_page_knows_who_is_the_owner(urls, owner):
    assert ask(urls["readme"])[1]["owner"] is False
    assert ask(urls["readme"], **owner)[1]["owner"] is True
