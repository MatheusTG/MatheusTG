import pytest

from rules import Access, EditRefused, Settings, needs_review

SETTINGS = Settings(
    visitors=True,
    access={"color": Access.FREE, "phrase": Access.REVIEW, "links": Access.BLOCKED},
)


def test_free_item_skips_review():
    assert not needs_review({"color": "green"}, SETTINGS)


def test_one_reviewed_item_holds_the_whole_edit():
    assert needs_review({"color": "green", "phrase": "Hi"}, SETTINGS)


@pytest.mark.parametrize(
    "changes",
    [{"links": "x"}, {"unknown": "x"}, {"color": "green", "links": "x"}, {}],
)
def test_refuses_blocked_unknown_and_empty(changes):
    with pytest.raises(EditRefused):
        needs_review(changes, SETTINGS)


def test_refuses_everything_while_visitors_are_off():
    with pytest.raises(EditRefused):
        needs_review({"color": "green"}, Settings(access=SETTINGS.access))
