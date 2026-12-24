import json
import os
import secrets
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import players
import session
from web import Handler, cookie, now

# the number of the account never changes, while a name can go to someone else
OWNER_ID = 101060803
GAME = "game."  # how the state starts when a player signs in, instead of the owner


def ask_github(url, body=None, token=None):
    headers = {"Accept": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = urlencode(body).encode() if body else None
    with urlopen(Request(url, data, headers), timeout=10) as answer:
        return json.load(answer)


def find_account(code):
    """The number and the name of the account of whoever has just come back from GitHub with this code."""
    answer = ask_github("https://github.com/login/oauth/access_token", {
        "client_id": os.environ["GITHUB_CLIENT_ID"],
        "client_secret": os.environ["GITHUB_CLIENT_SECRET"],
        "code": code,
    })
    if "access_token" not in answer:  # the code expired or was already used
        return None
    return ask_github("https://api.github.com/user", token=answer["access_token"])


class handler(Handler):
    def do_GET(self):
        if "code" in self.query:
            self.finish_login(self.query["code"])
        elif "error" in self.query:  # gave up on GitHub's page
            self.redirect("/play.html" if self.is_player else "/")
        else:
            state = (GAME if self.query.get("to") == "game" else "") + secrets.token_urlsafe()
            query = urlencode({"client_id": os.environ["GITHUB_CLIENT_ID"], "state": state})
            self.redirect(
                f"https://github.com/login/oauth/authorize?{query}", cookie("login", state, 600)
            )

    @property
    def is_player(self):
        return self.query.get("state", "").startswith(GAME)

    def finish_login(self, code):
        # without this, a link could sign someone in with a code that isn't theirs
        started_here = self.query.get("state", "") == self.cookies.get("login")
        account = find_account(code) if started_here else None
        lasts = int(session.LASTS.total_seconds())
        if self.is_player:
            if account:
                player = players.Player(account["id"], account["login"])
                signed = cookie("player", players.create_cookie(player, now()), lasts)
                self.redirect("/play.html?ranking=open", signed)
            else:
                self.redirect("/play.html?ranking=refused")
        elif account and account["id"] == OWNER_ID:
            self.redirect("/", cookie("session", session.create(now()), lasts))
        else:
            self.redirect("/?login=refused")
