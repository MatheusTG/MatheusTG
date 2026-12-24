from datetime import UTC, datetime, timedelta
from http.client import HTTPConnection
from http.cookies import SimpleCookie
from urllib.parse import parse_qsl, urlsplit

import pytest

import players
import session
from api import login, logout

NOW = datetime(2026, 1, 1, tzinfo=UTC)


@pytest.fixture
def visit(serve, monkeypatch):
    monkeypatch.setenv("GITHUB_CLIENT_ID", "id")
    monkeypatch.setenv("GITHUB_CLIENT_SECRET", "secret")
    addresses = {
        module: urlsplit(serve(module.handler)).netloc for module in (login, logout)
    }

    def visit(module, path="/", cookies=""):
        connection = HTTPConnection(addresses[module])
        connection.request("GET", path, headers={"Cookie": cookies})
        response = connection.getresponse()
        connection.close()
        assert response.status == 302
        return response.getheader("Location"), response.getheader("Set-Cookie", "")

    return visit


@pytest.fixture
def github(monkeypatch):
    accounts = {"owner's code": login.OWNER_ID, "visitor's code": 1}

    def answer(url, body=None, token=None):
        if token:
            return {"id": accounts[token], "login": "Someone"}
        return {"access_token": body["code"]} if body["code"] in accounts else {"error": "bad code"}

    monkeypatch.setattr(login, "ask_github", answer)


def test_owner_signs_in(visit, github):
    address, started = visit(login)
    state = dict(parse_qsl(urlsplit(address).query))["state"]
    assert address.startswith("https://github.com/login/oauth/authorize?client_id=id&")

    address, signed_in = visit(login, f"/?code=owner's%20code&state={state}", started)
    assert address == "/"
    assert "HttpOnly; Secure; SameSite=Lax" in signed_in
    assert session.is_valid(SimpleCookie(signed_in)["session"].value, datetime.now(UTC))


@pytest.mark.parametrize("code", ["visitor's%20code", "expired"])
def test_other_accounts_stay_out(visit, github, code):
    assert visit(login, f"/?code={code}&state=x", "login=x") == ("/?login=refused", "")


@pytest.mark.parametrize("cookies", ["", "login=other"])
def test_login_started_somewhere_else(visit, github, cookies):
    assert visit(login, "/?code=owner's%20code&state=x", cookies) == ("/?login=refused", "")
    assert visit(login, "/?code=owner's%20code", cookies) == ("/?login=refused", "")


def test_a_player_signs_in_without_becoming_the_owner(visit, github):
    address, started = visit(login, "/?to=game")
    state = dict(parse_qsl(urlsplit(address).query))["state"]
    for code, account in {"visitor's%20code": 1, "owner's%20code": login.OWNER_ID}.items():
        address, signed_in = visit(login, f"/?code={code}&state={state}", started)
        assert address == "/play.html?ranking=open"
        cookies = SimpleCookie(signed_in)
        assert list(cookies) == ["player"]
        player = players.from_cookie(cookies["player"].value, datetime.now(UTC))
        assert player == (account, "Someone")


def test_a_player_who_could_not_sign_in_goes_back_to_the_game(visit, github):
    for path in ("/?code=expired&state=game.x", "/?code=visitor's%20code&state=game.y"):
        assert visit(login, path, "login=game.x") == ("/play.html?ranking=refused", "")
    assert visit(login, "/?error=access_denied&state=game.x") == ("/play.html", "")


def test_giving_up_goes_back_to_the_editor(visit):
    assert visit(login, "/?error=access_denied&state=x") == ("/", "")


def test_signing_out_erases_the_session(visit):
    address, cookie = visit(logout)
    assert address == "/"
    assert cookie.startswith("session=; Max-Age=0;")


def test_session_ends(monkeypatch):
    monkeypatch.setenv("SESSION_KEY", "session key")
    created = session.create(NOW)
    assert session.is_valid(created, NOW + timedelta(days=29))
    assert not session.is_valid(created, NOW + timedelta(days=31))


@pytest.mark.parametrize("forged", ["", "9999999999", "9999999999.", "x.y", "9999999999.é"])
def test_forged_session(monkeypatch, forged):
    monkeypatch.setenv("SESSION_KEY", "session key")
    assert not session.is_valid(forged, NOW)


def test_changing_the_key_signs_everyone_out(monkeypatch):
    monkeypatch.setenv("SESSION_KEY", "old key")
    created = session.create(NOW)
    monkeypatch.setenv("SESSION_KEY", "new key")
    assert not session.is_valid(created, NOW)


def test_empty_key_is_refused(monkeypatch):
    monkeypatch.setenv("SESSION_KEY", "")
    with pytest.raises(RuntimeError):
        session.create(NOW)
