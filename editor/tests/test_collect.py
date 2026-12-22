import json
from datetime import date, timedelta

import pytest

import collect


def answer(url, token=None, body=None):
    if "/contributions?" in url:
        year = url.split("from=")[1][:4]
        return "".join(
            f'<td data-date="{year}-01-0{day}" id="d{day}"></td>'
            f'<tool-tip for="d{day}">{text} on January {day}.</tool-tip>'
            for day, text in enumerate(["1,200 contributions", "1 contribution", "No contributions"], 1)
        )
    assert token == "token"
    if body:
        years = json.loads(body)["query"].count("contributionsCollection")
        totals = {"totalCommitContributions": 10, "totalPullRequestContributions": 2}
        return json.dumps({"data": {"user": {f"y{n}": totals for n in range(years)}}})
    return json.dumps({"public_repos": 3, "owned_private_repos": 4})


def test_writes_what_the_drawings_read(monkeypatch, tmp_path):
    monkeypatch.setattr(collect, "fetch", answer)
    monkeypatch.setattr(collect, "STATS_FILE", tmp_path / "stats.json")
    monkeypatch.setenv("STATS_TOKEN", "token")
    collect.main()
    stats = json.loads((tmp_path / "stats.json").read_text())
    years = len(stats["weeks"])
    assert stats["weeks"]["2022"][0] == 1201
    assert stats["commits"] == [10, 10 * years]
    assert stats["pull_requests"] == [2, 2 * years]
    assert stats["repositories"] == 7
    assert stats["longest_streak"][1] == 2


def test_stops_when_the_calendar_changes(monkeypatch):
    monkeypatch.setattr(collect, "fetch", lambda url: "<html></html>")
    with pytest.raises(SystemExit, match="page may have changed"):
        collect.read_calendar(date(2026, 1, 1))


def test_streak_ends_on_an_empty_day():
    days = {date(2026, 1, 1) + timedelta(n): count for n, count in enumerate([1, 2, 0, 3, 1, 1])}
    assert collect.longest_streak(days) == 3
