"""Updates stats.json with the GitHub numbers: STATS_TOKEN=... python collect.py"""

import json
import os
import re
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

USER = "MatheusTG"
FIRST_YEAR = 2022
TIMEZONE = ZoneInfo("America/Sao_Paulo")
STATS_FILE = Path(__file__).with_name("stats.json")


def fetch(url, token=None, body=None):
    headers = {"User-Agent": "profile-stats"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = Request(url, headers=headers, data=body)
    try:
        with urlopen(request, timeout=30) as response:
            return response.read().decode()
    except HTTPError as error:
        reason = " ".join(error.read().decode().split())[:200]
        raise SystemExit(f"{error.code} from {url.split('?')[0]}: {reason}")


def read_calendar(today):
    days = {}
    for year in range(FIRST_YEAR, today.year + 1):
        page = fetch(f"https://github.com/users/{USER}/contributions?from={year}-01-01&to={year}-12-31")
        cells = re.findall(r'data-date="([\d-]+)" id="([^"]+)"', page)
        tooltips = dict(re.findall(r'<tool-tip[^>]* for="([^"]+)"[^>]*>([^<]*)', page))
        if not cells or not tooltips:
            raise SystemExit(f"No contributions found for {year}, the GitHub page may have changed")
        for day, cell in cells:
            if day <= today.isoformat():
                number = re.match(r"[\d,]+", tooltips[cell].strip())
                days[date.fromisoformat(day)] = int(number[0].replace(",", "")) if number else 0
    return days


def longest_streak(days):
    best = current = 0
    for day in sorted(days):
        current = current + 1 if days[day] else 0
        best = max(best, current)
    return best


def contributions_per_week(days):
    weeks = {}
    for day, contributions in days.items():
        year = weeks.setdefault(str(day.year), [0] * 53)
        year[(day.timetuple().tm_yday - 1) // 7] += contributions
    return weeks


def read_contributions(last_year, token):
    # GitHub answers at most one year at a time
    years = "".join(
        f'y{year}: contributionsCollection(from: "{year}-01-01T00:00:00Z", to: "{year}-12-31T23:59:59Z") '
        "{ totalCommitContributions totalPullRequestContributions } "
        for year in range(FIRST_YEAR, last_year + 1)
    )
    body = json.dumps({"query": f'{{ user(login: "{USER}") {{ {years} }} }}'}).encode()
    answer = json.loads(fetch("https://api.github.com/graphql", token, body))
    return list(answer["data"]["user"].values())


def full_totals(year, token):
    """Totals that include private repositories, which only the token can see."""
    profile = json.loads(fetch("https://api.github.com/user", token))
    if "owned_private_repos" not in profile:
        raise SystemExit("STATS_TOKEN needs the read:user scope")

    years = read_contributions(year, token)
    return {
        "commits": [years[-1]["totalCommitContributions"], sum(y["totalCommitContributions"] for y in years)],
        "pull_requests": [
            years[-1]["totalPullRequestContributions"],
            sum(y["totalPullRequestContributions"] for y in years),
        ],
        "repositories": profile["public_repos"] + profile["owned_private_repos"],
    }


def main():
    today = datetime.now(TIMEZONE).date()
    days = read_calendar(today)
    this_year = {day: n for day, n in days.items() if day.year == today.year}

    stats = {
        "date": today.isoformat(),
        **full_totals(today.year, os.environ["STATS_TOKEN"]),
        "longest_streak": [longest_streak(this_year), longest_streak(days)],
        "weeks": contributions_per_week(days),
    }
    STATS_FILE.write_text(json.dumps(stats) + "\n")
    for name in ("commits", "pull_requests", "repositories"):
        print(name, stats[name])


if __name__ == "__main__":
    main()
