"""Updates the numbers of repos.json: STATS_TOKEN=... REPOS_TOKEN=... python collect_repos.py

The ones that the owner adds in the editor get in the file too, and wait there to be chosen.
The lines and the test files are counted in the Git history of each one.
"""

import json
import os
import subprocess
from datetime import datetime, timedelta
from pathlib import Path

from collect import TIMEZONE, USER, fetch
from count_code import count, is_mine

REPOS_FILE = Path(__file__).with_name("repos.json")
API = "https://api.github.com"
EDITOR = "https://matheustg-readme.vercel.app"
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
        if len(commit["parents"]) < 2 and is_mine(commit["commit"]["author"]["name"])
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
        "started": repo["started"] or days[0].isoformat(),
        "last_commit": days[-1].isoformat(),
        **count_or_keep(repo, token),
    }


def count_or_keep(repo, token):
    """The last numbers stay when the history can't be downloaded."""
    try:
        return count(f"https://github.com/{USER}/{repo['name']}.git", token)
    except subprocess.SubprocessError as error:
        reason = " ".join((getattr(error, "stderr", None) or type(error).__name__).split())
        warn(f"The code of {repo['name']} was not counted: {reason}")
        return {}


def warn(message):
    print(f"::warning::{message}")  # GitHub shows it in the page of the Action


def read_added():
    """The names that the owner published in the editor."""
    try:
        return json.loads(fetch(f"{EDITOR}/api/readme"))["items"].get("repos.added", [])
    except (SystemExit, OSError) as error:
        warn(f"The editor did not say which repositories are new: {error}")
        return []


def describe(name, token):
    found = json.loads(fetch(f"{API}/repos/{USER}/{name}", token))
    status = "Archived" if found["archived"] else "Active" if found["private"] else "Source"
    return {
        "name": found["name"], "private": found["private"], "status": status,
        "language": found["language"], "commits": 0, "recent_commits": 0, "lines": None,
        "started": None, "pull_requests": 0, "tests": None, "last_commit": None,
    }


def add(names, listed, token, today):
    """A new one that can't be read stays out, and doesn't stop the others."""
    known = {repo["name"].lower() for repo in listed}
    new = []
    for name in names:
        if name.lower() in known:
            continue
        try:
            repo = update(describe(name, token), token, today)
        except SystemExit as error:
            warn(f"{name} was not added. If it is private, REPOS_TOKEN needs access to it. {error}")
            continue
        if repo["name"].lower() not in known:  # it may have been renamed
            known.add(repo["name"].lower())
            new.append(repo)
    return new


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
    repos += add(read_added(), repos, private, today)
    owned = json.loads(fetch(f"{API}/user", public))["owned_private_repos"]
    write({
        "date": today.isoformat(),
        "private_not_listed": owned - sum(repo["private"] for repo in repos),
        "repos": sorted(repos, key=lambda repo: repo["last_commit"], reverse=True),
    })


if __name__ == "__main__":
    main()
