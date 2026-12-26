"""The ranking of Data Keeper, a game with its own site, which tells who the first places are."""

import json
import re
from datetime import timedelta
from urllib.request import urlopen

from psycopg.types.json import Jsonb

GAME_URL = "https://data-keeper-game.vercel.app"
PERIODS = ("all", "week")
FRESH = timedelta(minutes=1)
PATIENCE = 3  # seconds; the profile can't wait longer than this for an image


def first_places(db, period, now):
    """Asks the game at most once a minute. When it doesn't answer, the last places it told stay."""
    kept = db.execute("select places, asked_at from game_places").fetchone()
    if kept and now - kept[1] < FRESH:
        return kept[0][period]
    places = ask_game() or (kept[0] if kept else {period: [] for period in PERIODS})
    db.execute(
        """
        insert into game_places (places, asked_at) values (%s, %s)
        on conflict (only_row) do update set places = excluded.places, asked_at = excluded.asked_at
        """,
        [Jsonb(places), now],
    )
    return places[period]


def ask_game():
    """The first places of each period, or None if the game is off or said something strange."""
    try:
        with urlopen(f"{GAME_URL}/api/top", timeout=PATIENCE) as answer:
            told = json.load(answer)
        return {period: [clean(row) for row in told[period]] for period in PERIODS}
    except (OSError, ValueError, KeyError, TypeError):
        return None


def clean(row):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", row["name"]):
        raise ValueError("this is not a GitHub name")
    return {"place": int(row["place"]), "name": row["name"], "score": int(row["score"])}
