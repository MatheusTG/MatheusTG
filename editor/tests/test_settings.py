from datetime import timedelta

import storage
from rules import Access, Settings


def test_starts_empty_and_closed_to_visitors(db):
    assert storage.read_profile(db) == {}
    assert storage.read_settings(db) == Settings()


def test_saving_items_replaces_only_those(db):
    storage.save_items(db, {"card.color": "blue", "order": ["card", "card"]})
    storage.save_items(db, {"card.color": "green"})
    assert storage.read_profile(db) == {"card.color": "green", "order": ["card", "card"]}


def test_new_items_start_blocked(db):
    storage.save_items(db, {"card.color": "blue"})
    assert storage.read_settings(db).access == {"card.color": Access.BLOCKED}


def test_access_and_value_do_not_overwrite_each_other(db):
    storage.set_access(db, "card.color", Access.FREE)
    assert storage.read_profile(db) == {}
    storage.save_items(db, {"card.color": "blue"})
    assert storage.read_settings(db).access == {"card.color": Access.FREE}


def test_owner_opens_the_editor_for_a_while(db):
    storage.set_visitors(db, True)
    storage.set_duration(db, timedelta(days=2, minutes=30))
    storage.set_hourly_limit(db, 20)
    assert storage.read_settings(db) == Settings(
        visitors=True, duration=timedelta(days=2, minutes=30), hourly_limit=20
    )


def test_blocked_words_are_stored_normalized(db):
    storage.set_blocked_words(db, ["Não", "nao", "two  words", "!!"])
    assert storage.read_settings(db).blocked_words == ["nao", "two words"]
