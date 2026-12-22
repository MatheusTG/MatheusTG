import pytest
from client import ask

import api.edit
import notices
import storage
from rules import Access


@pytest.fixture
def submit(db, serve, monkeypatch):
    monkeypatch.setenv("RESEND_API_KEY", "key")
    storage.set_access(db, "card.color", Access.FREE)
    storage.set_access(db, "card.phrase", Access.REVIEW)
    storage.set_visitors(db, True)
    db.commit()
    url = f"{serve(api.edit.handler)}/api/edit"

    def submit(changes):
        edit = {"changes": changes, "author": "Ana", "show_author": False, "message": "Hello"}
        return ask(url, "POST", edit)

    return submit


def test_owner_is_told_only_about_edits_that_wait(submit, monkeypatch):
    sent = []
    monkeypatch.setattr(notices, "send", sent.append)
    submit({"card.color": "red"})
    assert sent == []
    submit({"card.phrase": "Olá"})
    assert sent == [
        "Ana sent an edit that waits for you:\n\n"
        'card.phrase: "Olá"\n\nMessage:\nHello\n\nhttps://localhost:8000'
    ]


def test_edit_is_saved_even_if_the_email_fails(submit, monkeypatch):
    def fail(text):
        raise OSError("no network")

    monkeypatch.setattr(notices, "send", fail)
    assert submit({"card.phrase": "Hi"}) == (201, {"status": "pending"})


def test_no_email_without_a_key(submit, monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY")
    monkeypatch.setattr(notices, "send", lambda text: pytest.fail("sent"))
    assert submit({"card.phrase": "Hi"}) == (201, {"status": "pending"})
