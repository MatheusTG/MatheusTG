import json
import subprocess

import pytest

import collect_repos


def commit(date, name="Matheus Teodoro", parents=1):
    return {"commit": {"author": {"name": name, "date": date}}, "parents": [{}] * parents}


OLD = {"status": "Live", "language": "C", "commits": 1, "recent_commits": 0, "lines": 10,
       "started": "2026-01-01", "pull_requests": 0, "tests": 2, "last_commit": "2026-01-01"}


@pytest.fixture
def repos_file(monkeypatch, tmp_path):
    file = tmp_path / "repos.json"
    file.write_text(json.dumps({"date": "2026-01-01", "private_not_listed": 0, "repos": [
        {"name": "open", "private": False, **OLD}, {"name": "closed", "private": True, **OLD},
    ]}))
    monkeypatch.setattr(collect_repos, "REPOS_FILE", file)
    monkeypatch.setenv("STATS_TOKEN", "stats")
    monkeypatch.setenv("REPOS_TOKEN", "repos")
    monkeypatch.setattr(collect_repos, "count", lambda address, token: {"lines": 70, "tests": 8})
    return file


def test_updates_the_numbers_and_keeps_the_rest(repos_file, monkeypatch):
    commits = {
        "open": [commit("2026-02-01T12:00:00Z")],
        "closed": [
            commit("2026-03-02T01:00:00Z"),  # still the first of March in Brazil
            commit("2026-03-05T12:00:00Z", parents=2),
            commit("2026-03-06T12:00:00Z", name="dependabot[bot]"),
            *[commit("2026-02-03T12:00:00Z")] * 120,
        ],
    }

    def answer(url, token=None, body=None):
        if url.endswith("/api/readme"):
            return json.dumps({"items": {}})
        if url.endswith("/user"):
            return json.dumps({"owned_private_repos": 4})
        name, rest = url.split("MatheusTG/")[1].split("/", 1)
        assert token == {"open": "stats", "closed": "repos"}[name]
        page = int(url.split("&page=")[1])
        items = commits[name] if rest.startswith("commits") else [{}] * 3
        return json.dumps(items[(page - 1) * 100:page * 100])

    monkeypatch.setattr(collect_repos, "fetch", answer)
    collect_repos.main()
    data = json.loads(repos_file.read_text())
    first, second = data["repos"]
    assert (first["name"], first["commits"], first["last_commit"]) == ("closed", 121, "2026-03-01")
    assert (second["name"], second["commits"], second["pull_requests"]) == ("open", 1, 3)
    assert (first["lines"], first["tests"], first["status"]) == (70, 8, "Live")
    assert data["private_not_listed"] == 3
    assert data["date"] != "2026-01-01"


def test_a_repository_it_can_not_read_changes_nothing(repos_file, monkeypatch):
    before = repos_file.read_text()

    def refuse(url, token=None, body=None):
        raise SystemExit("404")

    monkeypatch.setattr(collect_repos, "fetch", refuse)
    with pytest.raises(SystemExit):
        collect_repos.main()
    assert repos_file.read_text() == before


def test_brings_the_ones_added_in_the_editor(repos_file, monkeypatch, capsys):
    known = {"open": False, "closed": True, "New-One": True}

    def answer(url, token=None, body=None):
        if url.endswith("/api/readme"):
            return json.dumps({"items": {"repos.added": ["OPEN", "new-one", "New-One", "typo"]}})
        if url.endswith("/user"):
            return json.dumps({"owned_private_repos": 4})
        name = url.split("MatheusTG/")[1].split("/")[0]
        found = {other.lower(): other for other in known}.get(name.lower())
        if found is None:
            raise SystemExit("404")
        if "/commits" in url:
            return json.dumps([commit("2026-03-01T12:00:00Z"), commit("2026-02-01T12:00:00Z")])
        if "/pulls" in url:
            return "[]"
        return json.dumps(
            {"name": found, "private": known[found], "archived": False, "language": None}
        )

    monkeypatch.setattr(collect_repos, "fetch", answer)
    collect_repos.main()
    data = json.loads(repos_file.read_text())
    assert sorted(repo["name"] for repo in data["repos"]) == ["New-One", "closed", "open"]
    new = next(repo for repo in data["repos"] if repo["name"] == "New-One")
    assert (new["started"], new["last_commit"], new["commits"]) == ("2026-02-01", "2026-03-01", 2)
    assert (new["status"], new["lines"], new["tests"]) == ("Active", 70, 8)
    assert data["private_not_listed"] == 2
    assert "::warning::typo was not added" in capsys.readouterr().out


def test_the_last_count_stays_when_the_code_can_not_be_read(monkeypatch, capsys):
    def refuse(address, token):
        assert (address, token) == ("https://github.com/MatheusTG/open.git", "repos")
        raise subprocess.CalledProcessError(128, "git", stderr="not\nfound")

    monkeypatch.setattr(collect_repos, "count", refuse)
    assert collect_repos.count_or_keep({"name": "open"}, "repos") == {}
    assert "The code of open was not counted: not found" in capsys.readouterr().out


def test_the_update_goes_on_without_the_editor(monkeypatch, capsys):
    def refuse(url, token=None, body=None):
        raise OSError("no network")

    monkeypatch.setattr(collect_repos, "fetch", refuse)
    assert collect_repos.read_added() == []
    assert "::warning::" in capsys.readouterr().out


def test_the_file_keeps_its_format(monkeypatch, tmp_path):
    original = collect_repos.REPOS_FILE.read_text()
    monkeypatch.setattr(collect_repos, "REPOS_FILE", tmp_path / "repos.json")
    collect_repos.write(json.loads(original))
    assert collect_repos.REPOS_FILE.read_text() == original
