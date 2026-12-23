from xml.etree import ElementTree

import pytest

import pieces
from drawings.svg import COLORS

SVG = "{http://www.w3.org/2000/svg}"


def texts_in(root):
    return ["".join(text.itertext()) for text in root.iter(f"{SVG}text")]


@pytest.mark.parametrize("theme", COLORS)
def test_draws_the_default_texts(theme):
    root = ElementTree.fromstring(pieces.render({"order": ["banner"]}, 1, theme))
    assert texts_in(root) == [
        "Matheus Teodoro",
        "Data Science & Data Quality",
        "High-performance data processing · CS @ UTFPR",
    ]


def test_visitor_text_can_not_add_markup():
    items = {"order": ["banner"], "banner.name": "</text><script>"}
    pieces.check(items)
    root = ElementTree.fromstring(pieces.render(items, 1, "dark"))
    assert texts_in(root)[0] == "</text><script>"
    assert root.find(f".//{SVG}script") is None


def test_has_a_version_without_motion():
    root = ElementTree.fromstring(pieces.render({"order": ["banner"]}, 1, "dark"))
    still = root.find(f".//{SVG}g[@class='still']")
    assert len(still) == 18 + 27
    assert still.find(f".//{SVG}animate") is None


def test_phone_version_breaks_long_lines():
    svg = pieces.render({"order": ["banner"], "banner.role": "data " * 7}, 1, "dark", phone=True)
    root = ElementTree.fromstring(svg)
    assert root.get("width") == "440"
    assert texts_in(root)[1:3] == ["data data data data data", "data data"]


@pytest.mark.parametrize(("design", "says"), [
    ("typo", ["hmm, a 4?", "much better."]),
    ("bug", ["I'm a feature!", "0 bugs left", "…for now"]),
    ("laptop", []),
])
def test_stories_keep_the_texts_and_have_a_version_without_motion(design, says):
    items = {"order": ["banner"], "banner.design": design, "banner.name": "Ana"}
    for phone in (False, True):
        root = ElementTree.fromstring(pieces.render(items, 1, "dark", phone))
        assert texts_in(root)[0] == "Ana"
        assert texts_in(root)[3:] == says * 2
        for still in root.findall(f".//{SVG}g[@class='still']"):
            assert still.find(f".//{SVG}animate") is None


@pytest.mark.parametrize("design", ["typo", "bug", "laptop"])
def test_stories_end_where_they_start(design):
    items = {"order": ["banner"], "banner.design": design}
    root = ElementTree.fromstring(pieces.render(items, 1, "dark"))
    for animation in root.iter(f"{SVG}animate"):
        times = [float(time) for time in animation.get("keyTimes").split(";")]
        values = animation.get("values").split(";")
        assert times[0] == 0 and times[-1] == 1 and times == sorted(set(times))
        assert len(values) == len(times)
        if animation.get("attributeName") != "d":
            assert values[0] == values[-1]
