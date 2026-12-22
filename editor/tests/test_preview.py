import pytest
from client import ask

from api.preview import handler


@pytest.fixture
def preview_url(serve):
    return serve(handler) + "/"


def draft(items, theme="dark", phone=False, author=""):
    return {"items": items, "theme": theme, "phone": phone, "author": author}


def test_draws_a_draft_without_saving_it(preview_url):
    items = {"order": ["card"], "card.color": "green"}
    assert ask(preview_url, "POST", draft(items)) == (200, "<svg>dark green Hello</svg>")


def test_refuses_a_draft_it_can_not_draw(preview_url):
    assert ask(preview_url, "POST", draft({"order": ["unknown"]}))[0] == 403
    assert ask(preview_url, "POST", draft({"order": ["card"]}, theme="blue"))[0] == 400
