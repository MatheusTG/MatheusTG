import pytest
from client import ask

import session
from api import owned
from web import now


@pytest.fixture
def visit(serve, monkeypatch):
    monkeypatch.setenv("LIST_TOKEN", "list token")
    url = serve(owned.handler) + "/"
    return lambda: ask(url, Cookie=f"session={session.create(now())}")


def test_lists_every_page(visit, monkeypatch):
    repos = [{"name": f"repo-{n}", "private": n % 2 == 0, "description": "secret"} for n in range(130)]

    def answer(url, body=None, token=None):
        assert token == "list token"
        page = int(url.split("&page=")[1])
        return repos[(page - 1) * 100:page * 100]

    monkeypatch.setattr(owned, "ask_github", answer)
    status, content = visit()
    assert status == 200
    assert len(content["repos"]) == 130
    assert content["repos"][0] == {"name": "repo-0", "private": True}


def test_only_the_owner_sees_the_names(serve, monkeypatch):
    monkeypatch.setenv("LIST_TOKEN", "list token")
    monkeypatch.setattr(owned, "ask_github", lambda *_, **__: pytest.fail("asked GitHub"))
    url = serve(owned.handler) + "/"
    assert ask(url)[0] == 403
    assert ask(url, Cookie="session=9999999999.x")[0] == 403


def test_without_a_token_the_names_are_typed(visit, monkeypatch):
    monkeypatch.delenv("LIST_TOKEN")
    assert visit() == (200, {"repos": None})


def test_an_expired_token_does_not_break_the_editor(visit, monkeypatch, capsys):
    def refuse(url, body=None, token=None):
        raise OSError("401")

    monkeypatch.setattr(owned, "ask_github", refuse)
    assert visit() == (200, {"repos": None})
    assert "list token" not in capsys.readouterr().err
