from datetime import UTC, datetime, timedelta

import pytest

import storage
from rules import Access, EditRefused


def at(minutes):
    return datetime(2026, 1, 1, tzinfo=UTC) + timedelta(minutes=minutes)


@pytest.fixture
def open_db(db):
    storage.save_items(db, {"card.color": "blue", "card.phrase": "Hello"})
    storage.set_access(db, "card.color", Access.FREE)
    storage.set_access(db, "card.phrase", Access.REVIEW)
    storage.set_visitors(db, True)
    return db


def test_free_edit_is_live_until_its_time_is_up(open_db):
    storage.submit(open_db, {"card.color": "green"}, at(0), "visitor", "Ana", show_author=True)
    shown = storage.on_air(open_db, at(59))
    assert shown.items == {"card.color": "green", "card.phrase": "Hello"}
    assert (shown.author, shown.until) == ("Ana", at(60))
    assert storage.on_air(open_db, at(60)).items["card.color"] == "blue"


def test_reviewed_edit_counts_time_from_the_approval(open_db):
    edit = storage.submit(open_db, {"card.phrase": "Hi"}, at(0), "visitor")["id"]
    assert storage.on_air(open_db, at(1)).items["card.phrase"] == "Hello"
    storage.approve(open_db, edit, at(300))
    assert storage.on_air(open_db, at(359)).items["card.phrase"] == "Hi"
    assert storage.on_air(open_db, at(360)).items["card.phrase"] == "Hello"


def test_approving_twice_does_not_restart_the_clock(open_db):
    edit = storage.submit(open_db, {"card.phrase": "Hi"}, at(0), "visitor")["id"]
    storage.approve(open_db, edit, at(10))
    storage.approve(open_db, edit, at(50))
    assert storage.on_air(open_db, at(50)).until == at(70)


def test_late_approval_goes_on_top_of_newer_edits(open_db):
    storage.set_access(open_db, "card.color", Access.REVIEW)
    first = storage.submit(open_db, {"card.color": "coral"}, at(0), "visitor")["id"]
    storage.set_access(open_db, "card.color", Access.FREE)
    storage.submit(open_db, {"card.color": "green"}, at(5), "visitor")
    storage.approve(open_db, first, at(10))
    assert storage.on_air(open_db, at(11)).items["card.color"] == "coral"


def test_removed_edit_leaves_the_air_and_can_not_be_approved(open_db):
    live = storage.submit(open_db, {"card.color": "green"}, at(0), "visitor")["id"]
    rejected = storage.submit(open_db, {"card.phrase": "Hi"}, at(0), "visitor")["id"]
    storage.remove(open_db, live)
    storage.remove(open_db, rejected)
    storage.approve(open_db, rejected, at(1))
    assert storage.on_air(open_db, at(1)).items == {"card.color": "blue", "card.phrase": "Hello"}


def test_new_duration_only_applies_to_new_edits(open_db):
    storage.submit(open_db, {"card.color": "green"}, at(0), "visitor")
    storage.set_duration(open_db, timedelta(hours=2))
    assert storage.on_air(open_db, at(70)).items["card.color"] == "blue"
    storage.submit(open_db, {"card.color": "coral"}, at(80), "visitor")
    assert storage.on_air(open_db, at(180)).items["card.color"] == "coral"


def test_refused_edit_is_not_saved(open_db):
    for changes in ({"links": "x"}, {"card.color": 1}):
        with pytest.raises(EditRefused):
            storage.submit(open_db, changes, at(0), "visitor")
    assert storage.history(open_db) == []


def test_history_shows_messages_newest_first(open_db):
    storage.submit(open_db, {"card.color": "green"}, at(0), "visitor", message="Nice profile!")
    storage.submit(open_db, {"card.phrase": "Hi"}, at(1), "visitor")
    newest, oldest = storage.history(open_db)
    assert (newest["status"], newest["message"]) == ("pending", "")
    assert (oldest["status"], oldest["message"]) == ("live", "Nice profile!")


@pytest.mark.parametrize(
    "text", [{"author": "a" * 25}, {"author": "a\nb"}, {"message": "a" * 501}]
)
def test_invalid_name_or_message_is_refused(open_db, text):
    with pytest.raises(EditRefused):
        storage.submit(open_db, {"card.color": "green"}, at(0), "visitor", **text)


def test_each_visitor_has_an_hourly_limit(open_db):
    storage.set_hourly_limit(open_db, 2)
    storage.submit(open_db, {"card.color": "green"}, at(0), "visitor")
    storage.submit(open_db, {"card.phrase": "Hi"}, at(30), "visitor")
    with pytest.raises(EditRefused):
        storage.submit(open_db, {"card.color": "coral"}, at(59), "visitor")
    storage.submit(open_db, {"card.color": "coral"}, at(59), "someone else")
    storage.submit(open_db, {"card.color": "coral"}, at(60), "visitor")


def test_sender_is_erased_after_a_day(open_db):
    storage.submit(open_db, {"card.color": "green"}, at(0), "visitor")
    storage.submit(open_db, {"card.color": "green"}, at(24 * 60), "visitor")
    assert [edit["sender"] for edit in storage.history(open_db)] == ["visitor", None]


def test_blocked_words_are_refused_in_public_text_only(open_db):
    storage.set_blocked_words(open_db, ["Rude"])
    with pytest.raises(EditRefused):
        storage.submit(open_db, {"card.color": "green"}, at(0), "visitor", author="r u d e")
    with pytest.raises(EditRefused):
        storage.submit(open_db, {"card.phrase": "so RÜD3!"}, at(0), "visitor")
    storage.submit(open_db, {"card.color": "green"}, at(0), "visitor", message="rude")
