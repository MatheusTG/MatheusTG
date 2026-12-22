from dataclasses import replace
from datetime import UTC, datetime, timedelta

from rules import Access, Edit, OnAir, Settings, on_air

PROFILE = {"banner": "threads", "color": "blue", "phrase": "Hello"}
SETTINGS = Settings(visitors=True, access=dict.fromkeys(PROFILE, Access.FREE))


def at(minutes):
    return datetime(2026, 1, 1, tzinfo=UTC) + timedelta(minutes=minutes)


def edit(minute, author="", show_author=False, lasts=60, **changes):
    return Edit(changes, at(minute), timedelta(minutes=lasts), author, show_author)


ANA = edit(0, "Ana", True, banner="particles")
BRUNO = edit(30, "Bruno", False, color="green")


def show(edits, minute, settings=SETTINGS, profile=PROFILE):
    return on_air(profile, edits, settings, at(minute))


def test_shows_the_profile_when_nobody_edited():
    assert show([], 0) == OnAir(PROFILE)


def test_edit_goes_live_with_its_author():
    shown = show([ANA], 1)
    assert shown.items == PROFILE | {"banner": "particles"}
    assert shown.author == "Ana"


def test_next_edit_builds_on_the_last_and_restarts_the_clock():
    shown = show([ANA, BRUNO], 31)
    assert shown.items == {"banner": "particles", "color": "green", "phrase": "Hello"}
    assert shown.until == at(90)


def test_author_stays_hidden_unless_they_ask():
    assert show([ANA, BRUNO], 31).author == ""


def test_expires_exactly_when_the_time_is_up():
    assert show([ANA, BRUNO], 89).items["color"] == "green"
    assert show([ANA, BRUNO], 90) == OnAir(PROFILE)


def test_removing_one_edit_keeps_the_others():
    assert show([BRUNO], 31).items == PROFILE | {"color": "green"}


def test_edit_after_expiry_starts_from_the_profile():
    late = edit(700, color="coral")
    assert show([ANA, BRUNO, late], 701).items == PROFILE | {"color": "coral"}


def test_turning_visitors_off_restores_the_profile():
    assert show([ANA], 1, replace(SETTINGS, visitors=False)) == OnAir(PROFILE)


def test_owner_changes_show_under_a_visitor_edit():
    assert show([ANA], 1, profile=PROFILE | {"phrase": "New"}).items == {
        "banner": "particles", "color": "blue", "phrase": "New",
    }


def test_new_duration_does_not_revive_expired_edits():
    longer = replace(SETTINGS, duration=timedelta(hours=2))
    assert show([ANA], 70, longer) == OnAir(PROFILE)


def test_blocking_an_item_takes_its_edits_off_air():
    settings = replace(SETTINGS, access=SETTINGS.access | {"color": Access.BLOCKED})
    shown = show([ANA, BRUNO], 31, settings)
    assert shown.items == PROFILE | {"banner": "particles"}
    assert shown.author == "Ana"
    assert shown.until == at(60)
