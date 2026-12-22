import re
from xml.etree import ElementTree

import pytest

import pieces
from drawings.svg import COLORS

DESIGNS = [
    (name, design)
    for name, piece in pieces.PIECES.items() if name != "signature"
    for design in piece.designs
]


@pytest.mark.parametrize("phone", [False, True])
@pytest.mark.parametrize("theme", COLORS)
@pytest.mark.parametrize(("name", "design"), DESIGNS)
def test_every_design_is_a_complete_svg(name, design, theme, phone):
    svg = pieces.render({"order": [name], f"{name}.design": design}, 1, theme, phone)
    root = ElementTree.fromstring(svg)
    assert int(root.get("width")) <= (440 if phone else 880)
    assert re.findall(r"https?://[^\"]+", svg) == ["http://www.w3.org/2000/svg"]
    assert "prefers-reduced-motion" in svg


@pytest.mark.parametrize(("name", "design"), DESIGNS)
def test_every_option_reaches_the_drawing(name, design):
    piece = pieces.PIECES[name]
    for option in piece.options.keys() - piece.designs[design].hides:
        text = piece.options[option]
        items = {"order": [name], f"{name}.design": design, f"{name}.{option}": "<&>"}
        assert text.default != "<&>"
        assert "&lt;&amp;&gt;" in pieces.render(items, 1, "dark")
        assert "&lt;&amp;&gt;" in pieces.render(items, 1, "dark", phone=True)


def test_text_that_does_not_fit_is_cut():
    long = {"order": ["about"], "about.intro": "long words " * 14, "about.more": "word " * 25}
    lines = pieces.render(long, 1, "dark").count('font-size="20"')
    assert lines == 4
