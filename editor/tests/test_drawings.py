import re
from xml.etree import ElementTree

import pytest

import pieces
from drawings import now, toolkit
from drawings.svg import COLORS, EMPTY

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
        if not isinstance(text, pieces.Text):
            continue  # the table of repositories has its own tests
        items = {"order": [name], f"{name}.design": design, f"{name}.{option}": "<&>"}
        assert text.default != "<&>"
        assert "&lt;&amp;&gt;" in pieces.render(items, 1, "dark")
        assert "&lt;&amp;&gt;" in pieces.render(items, 1, "dark", phone=True)


def test_text_that_does_not_fit_is_cut():
    long = {"order": ["about"], "about.intro": "long words " * 14, "about.more": "word " * 25}
    lines = pieces.render(long, 1, "dark").count('font-size="20"')
    assert lines == 4


@pytest.mark.parametrize(
    ("left", "digits"), [(3599, "5959"), (61, "0101"), (9, "0009"), (7325, "20205"), (86399, "235959")]
)
def test_clock_of_the_signature_starts_at_the_time_left(left, digits):
    svg = pieces.render({"order": ["signature"]}, 1, "dark", left=left)
    counts = [int(steps) for steps in re.findall(r"steps\((\d+),", svg)]
    moved = [int(y) // -22 for y in re.findall(r"infinite;transform:translateY\((-?\d+)px\)", svg)]
    assert "".join(str(count - 1 - y) for count, y in zip(counts, moved, strict=True)) == digits


def test_signature_without_a_name_and_for_days():
    items = {"order": ["signature"]}
    assert pieces.render(items, 1, "dark") == pieces.render(items, 1, "dark", left=0) == EMPTY
    assert "last edited by a visitor" in pieces.render(items, 1, "dark", left=60)
    assert "3 days" in pieces.render(items, 1, "dark", left=3 * 86400)


def test_curve_starts_wrong_and_learns_to_separate_the_groups():
    def mistakes(weights):
        above = sum(y > now.height_at(weights, x) for x, y in now.ABOVE)
        return above + sum(y < now.height_at(weights, x) for x, y in now.BELOW)

    first, *_, last = now.train()
    assert mistakes(first) > 0
    assert mistakes(last) == 0


def test_every_design_of_the_toolkit_has_the_same_tools():
    def names(groups):
        return sorted(tool for tools in groups.values() for tool in tools)

    tools = names(toolkit.AREAS)
    assert tools == names({**toolkit.STAGES, "web": toolkit.WEB, "base": toolkit.BASE})
    assert tools == names({**toolkit.OTHERS, "main": ["C++", "Python", "SQL", "TypeScript"]})
    assert tools == names({**toolkit.BLOCKS, "main": toolkit.MAIN_BLOCK})
    assert toolkit.OUTLINES.keys() | toolkit.LOGOS.keys() >= set(tools)
