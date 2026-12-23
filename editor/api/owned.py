import os
import sys

from api.login import ask_github
from web import Handler

PAGE = 100


def read_repos(token):
    """Every repository of the owner, with the last changed first."""
    repos = []
    while True:
        batch = ask_github(
            "https://api.github.com/user/repos?affiliation=owner&sort=pushed"
            f"&per_page={PAGE}&page={len(repos) // PAGE + 1}",
            token=token,
        )
        repos += [{"name": repo["name"], "private": repo["private"]} for repo in batch]
        if len(batch) < PAGE:
            return repos


class handler(Handler):
    def do_GET(self):
        """The names to choose from, or null when GitHub can't be asked and they must be typed."""
        if not self.is_owner:
            self.reply_json(403, {"error": "only the owner can see this"})
            return
        repos = None
        if token := os.environ.get("LIST_TOKEN"):
            try:
                repos = read_repos(token)
            except OSError as error:  # the token expired, or GitHub is down
                print(f"The repositories could not be listed: {error}", file=sys.stderr)
        self.reply_json(200, {"repos": repos})
