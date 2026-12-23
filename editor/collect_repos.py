"""Updates the numbers of repos.json: STATS_TOKEN=... REPOS_TOKEN=... python collect_repos.py

Which repositories are listed, their status, lines and tests are still edited by hand.
"""

import json
import os
from datetime import datetime, timedelta
from pathlib import Path

from collect import TIMEZONE, USER, fetch

REPOS_FILE = Path(__file__).with_name("repos.json")
API = "https://api.github.com"
PAGE = 100


def read_all(path, token):
    """Every item of a list that GitHub gives in pages."""
    items = []
    while True:
        page = len(items) // PAGE + 1
        mark = "&" if "?" in path else "?"
        batch = json.loads(fetch(f"{API}/repos/{USER}/{path}{mark}per_page={PAGE}&page={page}", token))
        items += batch
        if len(batch) < PAGE:
            return items


def my_days(commits):
    """The day of each commit of mine. Merges don't count."""
    return sorted(
        datetime.fromisoformat(commit["commit"]["author"]["date"]).astimezone(TIMEZONE).date()
        for commit in commits
        if len(commit["parents"]) < 2 and "matheus" in commit["commit"]["author"]["name"].lower()
    )


def update(repo, token, today):
    days = my_days(read_all(f"{repo['name']}/commits", token))
    if not days:
        raise SystemExit(f"No commits found in {repo['name']}")
    month_ago = today - timedelta(days=30)
    return repo | {
        "commits": len(days),
        "recent_commits": sum(day >= month_ago for day in days),
        "pull_requests": len(read_all(f"{repo['name']}/pulls?state=all", token)),
        "last_commit": days[-1].isoformat(),
    }


def write(data):
    """One repository in each line, so that the changes are easy to read."""
    repos = ",\n".join(f"    {json.dumps(repo, ensure_ascii=False)}" for repo in data["repos"])
    REPOS_FILE.write_text(
        f'{{\n  "date": "{data["date"]}",\n'
        f'  "private_not_listed": {data["private_not_listed"]},\n'
        f'  "repos": [\n{repos}\n  ]\n}}\n'
    )


def main():
    # STATS_TOKEN can't see private repositories, and REPOS_TOKEN only reads the listed ones
    public, private = os.environ["STATS_TOKEN"], os.environ["REPOS_TOKEN"]
    today = datetime.now(TIMEZONE).date()
    listed = json.loads(REPOS_FILE.read_text())["repos"]
    repos = [update(repo, private if repo["private"] else public, today) for repo in listed]
    owned = json.loads(fetch(f"{API}/user", public))["owned_private_repos"]
    write({
        "date": today.isoformat(),
        "private_not_listed": owned - sum(repo["private"] for repo in repos),
        "repos": sorted(repos, key=lambda repo: repo["last_commit"], reverse=True),
    })


if __name__ == "__main__":
    main()
