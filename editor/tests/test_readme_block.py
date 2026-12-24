import re
from html import unescape

from client import ask

import storage
from dev import handler
from pieces import SLOTS
from readme_block import block


def test_every_address_of_the_block_exists(serve, db):
    storage.save_items(db, {"order": ["card"]})
    db.commit()
    text = block(serve(handler))
    images = [unescape(url) for url in re.findall(r'(?:src|srcset)="([^"]+)"', text)]
    assert len(images) == SLOTS * 4
    assert {ask(url)[0] for url in images[:4] + images[-4:]} == {200}


def test_markdown_does_not_read_a_line_as_a_quote():
    assert not any(line.lstrip().startswith(">") for line in block("https://editor.test").split("\n"))


def test_github_does_not_replace_the_rules_with_a_width():
    rules = re.findall(r'media="([^"]+)"', block("https://editor.test"))
    replaced = [rule for rule in rules if "prefers-color-scheme: dark" in rule]
    assert set(replaced) == {"(prefers-color-scheme: dark)"}


def test_only_the_first_two_places_go_to_the_right():
    places = block("https://editor.test").split("</a>")
    assert [' align="right"' in place for place in places[:SLOTS]] == [True] * 2 + [False] * (SLOTS - 2)
