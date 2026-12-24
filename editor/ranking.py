"""The ranking of the game, in Postgres: the best run of each player in each week
and in the challenge of each day."""

from datetime import datetime, time, timedelta, timezone

from psycopg.rows import dict_row

SHOWN = 10
BRASILIA = timezone(timedelta(hours=-3))  # days and weeks change when they do there
BETWEEN_RUNS = timedelta(seconds=15)  # no run is this short, and checking one takes work


class TooSoon(Exception):
    pass


def day_of(now):
    return now.astimezone(BRASILIA).date()


def end_of(day):
    return datetime.combine(day + timedelta(days=1), time(), BRASILIA)


def week_of(now):
    """The Monday of this week."""
    day = day_of(now)
    return day - timedelta(days=day.weekday())


def knock(db, player, now):
    """Notes that this player is sending a run. Says whether they may."""
    known = db.execute(
        "select blocked, sent_at from players where account = %s for update", [player.account]
    ).fetchone()
    if known and known[0]:
        return False
    if known and now - known[1] < BETWEEN_RUNS:
        raise TooSoon
    db.execute(
        """
        insert into players (account, name, sent_at) values (%s, %s, %s)
        on conflict (account) do update set name = excluded.name, sent_at = excluded.sent_at
        """,
        [player.account, player.name, now],
    )
    return True


def save(db, player, seed, result, now):
    """Keeps the run if it is the best one of the player in this week."""
    owner = db.execute("select account from scores where seed = %s", [seed]).fetchone()
    if owner and owner[0] != player.account:
        raise ValueError("someone else played this run")
    db.execute(
        """
        insert into scores (account, week, score, seconds, level, cleaned, seed, sent_at)
        values (%(account)s, %(week)s, %(score)s, %(seconds)s, %(level)s, %(cleaned)s, %(seed)s, %(now)s)
        on conflict (account, week) do update set
            score = excluded.score, seconds = excluded.seconds, level = excluded.level,
            cleaned = excluded.cleaned, seed = excluded.seed, sent_at = excluded.sent_at
        where scores.score < excluded.score
        """,
        result | {"account": player.account, "week": week_of(now), "seed": seed, "now": now},
    )


def save_daily(db, player, day, result, now):
    """Keeps the run if it is the best one of the player in the challenge of this day."""
    db.execute(
        """
        insert into daily_scores (account, day, score, seconds, level, cleaned, sent_at)
        values (%(account)s, %(day)s, %(score)s, %(seconds)s, %(level)s, %(cleaned)s, %(now)s)
        on conflict (account, day) do update set
            score = excluded.score, seconds = excluded.seconds, level = excluded.level,
            cleaned = excluded.cleaned, sent_at = excluded.sent_at
        where daily_scores.score < excluded.score
        """,
        result | {"account": player.account, "day": day, "now": now},
    )


def best(db, account=None, week=None):
    """The first places, and also the place of this account. Without a week, of all time."""
    bests = """
        select distinct on (account) account, score, seconds, level, sent_at from scores
        where %(period)s::date is null or week = %(period)s
        order by account, score desc, sent_at
    """
    return places(db, bests, week, account)


def best_of_day(db, day, account=None):
    bests = """
        select account, score, seconds, level, sent_at from daily_scores where day = %(period)s
    """
    return places(db, bests, day, account)


def places(db, bests, period, account):
    rows = db.cursor(row_factory=dict_row).execute(
        f"""
        with bests as ({bests}), places as (
            select *, row_number() over (order by score desc, sent_at) as place from bests
        )
        select place, account, name, score, seconds, level from places join players using (account)
        where place <= %(shown)s or account = %(account)s
        order by place
        """,
        {"period": period, "account": account, "shown": SHOWN},
    )
    return rows.fetchall()


def forget(db, account):
    """Erases a player, unless they are blocked: then only the scores go, or they could come back."""
    erase_scores(db, account)
    db.execute("delete from players where account = %s and not blocked", [account])


def block(db, account):
    erase_scores(db, account)
    db.execute("update players set blocked = true where account = %s", [account])


def erase_scores(db, account):
    for table in ("scores", "daily_scores"):
        db.execute(f"delete from {table} where account = %s", [account])
