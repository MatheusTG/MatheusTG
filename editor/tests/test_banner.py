import re
from xml.etree import ElementTree

import pytest

import pieces
from drawings.svg import COLORS

SVG = "{http://www.w3.org/2000/svg}"


@pytest.mark.parametrize("theme", COLORS)
def test_draws_the_default_texts(theme):
    root = ElementTree.fromstring(pieces.render({"order": ["banner"]}, 1, theme))
    assert [text.text for text in root.iter(f"{SVG}text")] == [
        "Matheus Teodoro",
        "Data Science & Data Quality",
        "High-performance data processing · CS @ UTFPR",
    ]


def test_visitor_text_can_not_add_markup():
    items = {"order": ["banner"], "banner.name": "</text><script>"}
    pieces.check(items)
    root = ElementTree.fromstring(pieces.render(items, 1, "dark"))
    assert root.find(f"{SVG}text").text == "</text><script>"
    assert root.find(f".//{SVG}script") is None


def test_loads_nothing_from_outside():
    svg = pieces.render({"order": ["banner"]}, 1, "dark")
    assert set(re.findall(r"url\((data:font|#)", svg)) == {"data:font", "#"}
    assert re.findall(r"https?://[^\"]+", svg) == ["http://www.w3.org/2000/svg"]


def test_has_a_version_without_motion():
    root = ElementTree.fromstring(pieces.render({"order": ["banner"]}, 1, "dark"))
    still = root.find(f".//{SVG}g[@class='still']")
    assert len(still) == 18 + 27
    assert still.find(f".//{SVG}animate") is None


def test_phone_version_breaks_long_lines():
    svg = pieces.render({"order": ["banner"], "banner.role": "data " * 7}, 1, "dark", phone=True)
    root = ElementTree.fromstring(svg)
    assert root.get("width") == "440"
    texts = [text.text for text in root.iter(f"{SVG}text")]
    assert texts[1:3] == ["data data data data data", "data data"]
