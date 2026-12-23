import re
from xml.etree import ElementTree

import pytest

import pieces
import storage
from drawings import repos
from rules import Access, EditRefused
from web import now

ALL = list(repos.COLUMNS)


@pytest.fixture(autouse=True)
def table(monkeypatch):
    def repo(name, private, status, commits, lines, started, last_commit):
        return {
            "name": name, "private": private, "status": status, "language": "Python",
            "commits": commits, "recent_commits": 0, "lines": lines, "started": started,
            "pull_requests": 0, "tests": 0, "last_commit": last_commit,
        }

    monkeypatch.setattr(repos, "REPOS", [
        repo("secret", True, "Active", 5, 10, "2026-01-01", "2026-12-01"),
        repo("tool", False, "Source", 90, 20, "2024-01-01", "2026-11-01"),
        repo("site", False, "Live", 7, 3000, "2025-01-01", "2026-10-01"),
    ])
    monkeypatch.setitem(repos.DATA, "private_not_listed", 4)


def draw(phone=False, look=repos.draw, **options):
    default = {
        "title": "Repositories", "shown": ["secret", "tool", "site"], "sort": "last_commit",
        "columns": ALL, "status": {}, "descriptions": {}, "undescribed": [], "featured": [],
    }
    svg = look("dark", phone, **default | options)
    ElementTree.fromstring(svg)
    return svg


def names(svg):
    return re.findall(r">(secret|tool|site)<", svg)


@pytest.mark.parametrize("phone", [False, True])
@pytest.mark.parametrize(
    ("sort", "expected"),
    [
        ("last_commit", ["secret", "tool", "site"]),
        ("commits", ["tool", "site", "secret"]),
        ("lines", ["site", "tool", "secret"]),
        ("started", ["secret", "site", "tool"]),
        ("manual", ["site", "secret", "tool"]),
    ],
)
def test_order(sort, expected, phone):
    assert names(draw(phone, sort=sort, shown=["site", "secret", "tool"])) == expected


def test_shows_only_the_chosen_ones():
    svg = draw(shown=["deleted", "site"], sort="manual")
    assert names(svg) == ["site"]
    assert ">1 of " in svg


@pytest.mark.parametrize("phone", [False, True])
@pytest.mark.parametrize("look", [repos.draw, repos.cards])
def test_featured_ones_go_first(look, phone):
    svg = draw(phone, look, featured=["site", "deleted"])
    assert names(svg) == ["site", "secret", "tool"]
    assert "Featured, then most recent commits first, 3 of" in svg
    hidden = draw(phone, look, featured=["site"], shown=["tool"])
    assert "Featured" not in hidden


@pytest.mark.parametrize("phone", [False, True])
@pytest.mark.parametrize("look", [repos.draw, repos.cards])
def test_descriptions(look, phone):
    plain, full = draw(phone, look), draw(phone, look, descriptions={"tool": "Cuts <wood>"})
    assert "Cuts &lt;wood&gt;" in full
    height = [int(ElementTree.fromstring(svg).get("height")) for svg in (plain, full)]
    assert height[0] < height[1]


@pytest.mark.parametrize("phone", [False, True])
@pytest.mark.parametrize("look", [repos.draw, repos.cards])
def test_a_hidden_description_takes_no_space(look, phone):
    texts = {"tool": "Cuts wood", "site": "Sells wood"}
    svg = draw(phone, look, descriptions=texts, undescribed=["tool", "deleted"])
    assert "Cuts wood" not in svg and "Sells wood" in svg
    assert draw(phone, look, descriptions=texts, undescribed=["tool", "site"]) == draw(phone, look)


@pytest.mark.parametrize("columns", [[], ["status"], ["language"], ALL])
@pytest.mark.parametrize("phone", [False, True])
def test_cards_stay_inside_and_apart(columns, phone):
    svg = draw(phone, repos.cards, columns=columns, featured=["tool"], descriptions={"site": "word " * 16})
    root = ElementTree.fromstring(svg)
    boxes = [
        [float(rect.get(side)) for side in ("x", "y", "width", "height")]
        for rect in root.iter("{http://www.w3.org/2000/svg}rect") if rect.get("rx") == "6"
    ]
    assert len(boxes) == 3
    for i, (x, y, width, height) in enumerate(boxes):
        assert 24 <= x and x + width <= int(root.get("width")) - 24
        assert y + height < int(root.get("height")) - 30
        for a, b, w, h in boxes[:i]:
            assert x >= a + w or a >= x + width or y >= b + h or b >= y + height


def test_what_nobody_counted(monkeypatch):
    new = repos.REPOS[1] | {"name": "new", "language": None, "lines": None, "tests": None}
    monkeypatch.setattr(repos, "REPOS", [*repos.REPOS, new])
    assert draw(shown=["new"], sort="lines").count(">–<") == 2
    draw(shown=["new"], look=repos.cards, featured=["new"])
    draw(shown=["new"], look=repos.draw, phone=True)


def test_language_without_a_color(monkeypatch):
    monkeypatch.setattr(repos, "REPOS", [repos.REPOS[1] | {"language": "Zig"}])
    assert ">Zig<" in draw()


def test_private_ones_left_out_are_counted():
    assert "Private. 4 more are not listed." in draw()
    assert "5 private ones are not listed." in draw(shown=["tool"])


def test_status_chosen_by_the_owner():
    svg = draw(status={"tool": "Archived", "deleted": "Live"})
    assert ">Archived<" in svg and ">Source<" not in svg
    assert ">Live<" in svg


def test_table_has_only_the_chosen_columns():
    svg = draw(columns=["commits", "tests"])
    assert ">Commits<" in svg and ">Test files<" in svg
    assert ">Status<" not in svg and ">Active<" not in svg and ">Python<" not in svg


@pytest.mark.parametrize("columns", [ALL, ALL[:1], ALL[1:2], ALL[3:], ["status", "tests"]])
def test_columns_fill_the_table_without_touching(columns):
    end = 24 + repos.NAME.width
    for _, column, x in repos.places(columns):
        start = x if column.anchor == "start" else x - column.width
        assert start >= end + column.space - 0.01
        end = start + column.width
    assert end == pytest.approx(856)


def test_only_the_names():
    assert names(draw(columns=[])) == names(draw(True, columns=[])) == ["secret", "tool", "site"]


def test_phone_hides_the_columns_left_out():
    svg = draw(True, columns=["status"])
    assert ">Active<" in svg
    assert "commits<" not in svg and ">Python<" not in svg and ">Dec 2026<" not in svg


@pytest.mark.parametrize(
    "items",
    [
        {"repos.shown": ["fintech", "agenda"]},
        {"repos.columns": []},
        {"repos.sort": "manual"},
        {"repos.status": {}},
        {"repos.status": {"agenda": "Live"}},
        {"repos.descriptions": {"agenda": "A phone book"}},
        {"repos.featured": ["agenda", "fintech", "livestock"]},
        {"repos.undescribed": ["agenda"]},
        {"repos.added": ["new-one", ".github", "a_b.c"]},
    ],
)
def test_accepts_choices(items):
    pieces.check(items)


@pytest.mark.parametrize(
    "items",
    [
        {"repos.shown": []},
        {"repos.shown": ["unknown"]},
        {"repos.shown": ["agenda", "agenda"]},
        {"repos.shown": "agenda"},
        {"repos.shown": [["agenda"]]},
        {"repos.columns": ["size"]},
        {"repos.sort": "size"},
        {"repos.sort": ["manual"]},
        {"repos.status": ["agenda"]},
        {"repos.status": {"agenda": "Hacked"}},
        {"repos.status": {"agenda": ["Live"]}},
        {"repos.status": {"unknown": "Live"}},
        {"repos.descriptions": {"unknown": "x"}},
        {"repos.descriptions": {"agenda": "a" * 81}},
        {"repos.descriptions": {"agenda": 1}},
        {"repos.descriptions": "x"},
        {"repos.featured": ["agenda", "fintech", "livestock", "fast-feet"]},
        {"repos.undescribed": ["unknown"]},
        {"repos.added": ["a/b"]},
        {"repos.added": [".."]},
        {"repos.added": ["a\n"]},
        {"repos.added": ["a", "a"]},
        {"repos.added": [str(n) for n in range(11)]},
    ],
)
def test_refuses_unknown_choices(items):
    with pytest.raises(EditRefused):
        pieces.check(items)


def test_choices_are_saved_and_start_closed_to_visitors(db):
    items = {"repos.shown": ["fintech"], "repos.status": {"fintech": "Source"}}
    storage.save_items(db, items)
    assert storage.read_profile(db) == items
    storage.set_visitors(db, True)
    settings = storage.read_settings(db)
    options = [item for item in pieces.item_names() if item.startswith("repos.")]
    assert {settings.access_to(item) for item in options} == {"blocked"}


def test_visitors_can_never_add_a_repository(db):
    assert "repos.added" not in pieces.item_names()
    storage.set_visitors(db, True)
    with pytest.raises(EditRefused):
        storage.submit(db, {"repos.added": ["other"]}, now(), "visitor")


def test_blocked_words_in_a_description(db):
    storage.set_visitors(db, True)
    storage.set_access(db, "repos.descriptions", Access.FREE)
    storage.set_blocked_words(db, ["rude"])
    with pytest.raises(EditRefused, match="not allowed"):
        storage.submit(db, {"repos.descriptions": {"agenda": "so rude"}}, now(), "visitor")
