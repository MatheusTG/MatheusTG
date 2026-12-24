import json
import subprocess
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from client import ask

import players
import ranking
import session
from api import scores
from players import Player

NOW = datetime.now(UTC)
ANA, BIA = Player(1, "ana"), Player(2, "bia")


@pytest.fixture(scope="module")
def runs():
    script = Path(__file__).parent / "runs.mjs"
    done = subprocess.run(["node", script, "1", "2"], capture_output=True, text=True, check=True)
    return json.loads(done.stdout)


@pytest.fixture
def url(serve, db):
    db.commit()
    return serve(scores.handler) + "/"


def signed_in(player):
    return {"Cookie": f"player={players.create_cookie(player, NOW)}"}


def ticket(seed, age=3600):
    start = int((datetime.now(UTC) - timedelta(seconds=age)).timestamp())
    return players.sign("ticket", f"{seed}:{start}")


def entry(run, **changes):
    return {"ticket": ticket(run["seed"]), "log": run["log"], "score": run["score"]} | changes


def add(db, player, score, now=NOW, seed=None):
    db.execute(
        "insert into players (account, name, sent_at) values (%s, %s, %s) on conflict do nothing",
        [player.account, player.name, now],
    )
    result = {"score": score, "seconds": 60, "level": 3, "cleaned": 9}
    ranking.save(db, player, score if seed is None else seed, result, now)


def test_a_run_enters_the_ranking_with_the_score_of_the_server(url, runs):
    status, board = ask(url, "POST", entry(runs[0]), **signed_in(ANA))
    assert status == 200
    place = {
        "place": 1, "name": "ana", "score": runs[0]["score"], "seconds": runs[0]["seconds"],
        "level": board["all"][0]["level"], "mine": True,
    }
    assert board["me"] == "ana"
    assert board["all"] == board["week"] == [place]
    assert ask(url)[1]["all"] == [place | {"mine": False}]


def test_only_who_signed_in_can_send(url, runs):
    assert ask(url, "POST", entry(runs[0]))[0] == 401
    assert ask(url, "POST", entry(runs[0]), Cookie="player=1:ana:9999999999.x")[0] == 401


def test_runs_that_nobody_could_have_played(url, runs, monkeypatch):
    monkeypatch.setattr(ranking, "BETWEEN_RUNS", timedelta(0))
    run = runs[0]
    wrong = {
        "another seed": entry(run, ticket=ticket(runs[1]["seed"])),
        "forged ticket": entry(run, ticket=f"{run['seed']}:1.x"),
        "old ticket": entry(run, ticket=ticket(run["seed"], age=2 * 24 * 3600)),
        "faster than the clock": entry(run, ticket=ticket(run["seed"], age=5)),
        "unfinished": entry(run, log=run["log"][:-1]),
        "too fast": entry(run, log=[[1, 99, 0], *run["log"]]),
        "not a run": entry(run, log=["x"]),
        "goes on after the end": entry(run, log=[*run["log"], [1, 0, 0]]),
    }
    answers = {name: ask(url, "POST", body, **signed_in(ANA))[0] for name, body in wrong.items()}
    # with another seed the run may still end, but with another score
    assert answers.pop("another seed") in (400, 409)
    assert answers == dict.fromkeys(answers, 400)
    assert ask(url, "POST", entry(run, score=10**6), **signed_in(ANA))[0] == 409
    assert ask(url)[1]["all"] == []


def test_sending_again_too_soon(url, runs):
    assert ask(url, "POST", entry(runs[0]), **signed_in(ANA))[0] == 200
    assert ask(url, "POST", entry(runs[1]), **signed_in(ANA))[0] == 429


def test_two_accounts_can_not_send_the_same_run(url, runs):
    assert ask(url, "POST", entry(runs[0]), **signed_in(ANA))[0] == 200
    assert ask(url, "POST", entry(runs[0]), **signed_in(BIA))[0] == 400
    assert [row["name"] for row in ask(url)[1]["all"]] == ["ana"]


def test_each_player_has_only_the_best_run(db):
    for score in (50, 90, 70):
        add(db, ANA, score)
    add(db, BIA, 80)
    assert [(row["name"], row["score"]) for row in ranking.best(db)] == [("ana", 90), ("bia", 80)]


def test_the_week_starts_again_on_monday(db):
    monday = datetime(2026, 1, 5, tzinfo=UTC)
    add(db, ANA, 90, monday - timedelta(seconds=1))
    add(db, BIA, 40, monday)
    week = ranking.week_of(monday + timedelta(days=6))
    assert [row["name"] for row in ranking.best(db, week=week)] == ["bia"]
    assert [row["name"] for row in ranking.best(db)] == ["ana", "bia"]


def test_a_player_far_from_the_top_also_sees_their_place(db):
    for number in range(1, 13):
        add(db, Player(number, f"player-{number}"), 1000 - number)
    assert [row["place"] for row in ranking.best(db)] == list(range(1, 11))
    assert [row["place"] for row in ranking.best(db, account=12)] == [*range(1, 11), 12]


def test_the_owner_blocks_a_player(url, runs, db):
    assert ask(url, "POST", entry(runs[0]), **signed_in(ANA))[0] == 200
    owner = {"Cookie": f"session={session.create(NOW)}"}
    assert ask(url, "POST", {"block": 1})[0] == 400
    assert ask(url, "POST", {"block": 1}, **signed_in(BIA))[0] == 400
    assert ask(url, **owner)[1]["all"][0]["account"] == 1
    assert ask(url, "POST", {"block": 1}, **owner)[1]["all"] == []
    # erasing what is theirs doesn't open the door again
    assert ask(url, "POST", {"forget": True}, **signed_in(ANA))[0] == 204
    assert ask(url, "POST", entry(runs[1]), **signed_in(ANA))[0] == 403


def test_a_player_erases_everything_about_them(url, runs, db):
    assert ask(url, "POST", entry(runs[0]), **signed_in(ANA))[0] == 200
    assert ask(url, "POST", {"forget": True})[0] == 400
    assert ask(url, "POST", {"forget": True}, **signed_in(ANA))[0] == 204
    assert db.execute("select count(*) from players").fetchone() == (0,)


def test_signatures_of_one_kind_do_not_work_as_another(monkeypatch):
    monkeypatch.setenv("SESSION_KEY", "session key")
    cookie = players.create_cookie(ANA, NOW)
    assert players.from_cookie(cookie, NOW) == ANA
    assert players.from_cookie(cookie, NOW + timedelta(days=31)) is None
    assert players.from_cookie(session.create(NOW), NOW) is None
    with pytest.raises(ValueError):
        players.open_ticket(cookie, NOW)


def test_only_names_that_github_allows(monkeypatch):
    monkeypatch.setenv("SESSION_KEY", "session key")
    for name in ("<b>x</b>", "a:b", ""):
        with pytest.raises(ValueError):
            players.create_cookie(Player(1, name), NOW)


def daily(run, day, age=3600):
    start = int((datetime.now(UTC) - timedelta(seconds=age)).timestamp())
    signed = players.sign("daily", f"{run['seed']}:{start}:{day}")
    return {"daily": signed, "log": run["log"], "score": run["score"]}


def test_everyone_gets_the_same_challenge_until_the_day_ends(monkeypatch):
    monkeypatch.setenv("SESSION_KEY", "session key")
    morning = datetime(2026, 1, 5, 1, tzinfo=UTC)
    first, second = (players.create_daily(morning + timedelta(hours=h)) for h in (0, 22))
    assert first["seed"] == second["seed"] < 2**32
    assert (first["left"], second["left"]) == (23 * 3600, 3600)
    assert players.create_daily(morning + timedelta(hours=23))["seed"] != first["seed"]
    seed, age, day = players.open_daily(first["signed"], morning + timedelta(minutes=5))
    assert (seed, age, day.isoformat()) == (first["seed"], 300, "2026-01-05")


def test_the_challenge_has_a_ranking_of_its_own(url, runs):
    today = datetime.now(UTC).date()
    for player in (ANA, BIA):  # the same seed for both
        assert ask(url, "POST", daily(runs[0], today), **signed_in(player))[0] == 200
    board = ask(url)[1]
    assert [row["name"] for row in board["today"]] == ["ana", "bia"]
    assert board["all"] == board["week"] == []


def test_a_run_that_ends_after_midnight_counts_for_the_day_it_started(url, runs):
    yesterday = datetime.now(UTC).date() - timedelta(days=1)
    status, board = ask(url, "POST", daily(runs[0], yesterday), **signed_in(ANA))
    assert (status, board["today"]) == (200, [])


def test_a_ticket_of_one_kind_is_refused_as_the_other(url, runs):
    today = datetime.now(UTC).date()
    swapped = {"ticket": daily(runs[0], today)["daily"], "log": runs[0]["log"], "score": 1}
    assert ask(url, "POST", swapped, **signed_in(ANA))[0] == 400


def test_the_best_run_of_the_day_and_erasing_it(db):
    day = NOW.date()
    add(db, ANA, 1)
    for score in (50, 90, 70):
        result = {"score": score, "seconds": 60, "level": 3, "cleaned": 9}
        ranking.save_daily(db, ANA, day, result, NOW)
    assert [row["score"] for row in ranking.best_of_day(db, day)] == [90]
    ranking.forget(db, ANA.account)
    assert ranking.best_of_day(db, day) == []
