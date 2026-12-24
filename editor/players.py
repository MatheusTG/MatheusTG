"""Who plays the game: the cookie of each player and the ticket that starts a run."""

import hmac
import json
import os
import re
import secrets
import subprocess
from datetime import date, timedelta
from pathlib import Path
from typing import NamedTuple
from urllib.request import Request, urlopen

import ranking
from session import LASTS, signature

TICKET_LASTS = timedelta(days=1)
SLACK = 5  # seconds that the clocks of the game and of the server may disagree
NAME = r"[A-Za-z0-9_-]{1,40}"


class Player(NamedTuple):
    account: int
    name: str


def sign(kind, content):
    # the kind keeps a signature made for one thing from being accepted as another
    return f"{content}.{signature(f'{kind}:{content}')}"


def read(kind, signed):
    content, _, given = signed.rpartition(".")
    right = signature(f"{kind}:{content}")
    return content if hmac.compare_digest(given.encode(), right.encode()) else None


def create_cookie(player, now):
    if not re.fullmatch(NAME, player.name):
        raise ValueError("this is not a GitHub name")
    return sign("player", f"{player.account}:{player.name}:{int((now + LASTS).timestamp())}")


def from_cookie(signed, now):
    content = read("player", signed)
    if content is None:
        return None
    account, name, end = content.split(":")
    return Player(int(account), name) if now.timestamp() < int(end) else None


def create_ticket(now):
    """The server chooses the seed, so nobody can look for an easy one."""
    seed = secrets.randbits(32)
    return {"seed": seed, "signed": sign("ticket", f"{seed}:{int(now.timestamp())}")}


def create_daily(now):
    """The ticket of the challenge of the day, with the same seed for everyone."""
    day = ranking.day_of(now)
    # nobody can know the seed of tomorrow without the key
    seed = int(signature(f"day:{day}")[:8], 16)
    return {
        "seed": seed,
        "signed": sign("daily", f"{seed}:{int(now.timestamp())}:{day}"),
        "twist": day.weekday(),  # which of the TWISTS in rules.js
        "left": int((ranking.end_of(day) - now).total_seconds()),
    }


def open_ticket(signed, now):
    """The seed and how many seconds ago it was given."""
    seed, start = open_signed("ticket", signed).split(":")
    return int(seed), age_of(start, now)


def open_daily(signed, now):
    """The same, and the day of the challenge, which may have ended during the run."""
    seed, start, day = open_signed("daily", signed).split(":")
    return int(seed), age_of(start, now), date.fromisoformat(day)


def open_signed(kind, signed):
    content = read(kind, signed)
    if content is None:
        raise ValueError("this ticket is not from here")
    return content


def age_of(start, now):
    age = now.timestamp() - int(start)
    if age > TICKET_LASTS.total_seconds():
        raise ValueError("this ticket is too old")
    return age


def replay(seed, log, twist=None):
    """What the run is worth, from the same rules that the browser uses, or None if it is not valid."""
    text = json.dumps({"seed": seed, "log": log, "twist": twist})
    if site := os.environ.get("VERCEL_PROJECT_PRODUCTION_URL"):
        body = json.dumps({"text": text, "signature": signature(f"replay:{text}")}).encode()
        request = Request(f"https://{site}/api/replay", body, {"Content-Type": "application/json"})
        with urlopen(request, timeout=20) as answer:
            return json.load(answer)
    code = """
        import { check } from "./api/replay.js";
        import { readFileSync } from "node:fs";
        const { seed, log, twist } = JSON.parse(readFileSync(0, "utf8"));
        console.log(JSON.stringify(check(seed, log, twist)));
    """
    done = subprocess.run(
        ["node", "--input-type=module", "-e", code], cwd=Path(__file__).parent,
        input=text, capture_output=True, text=True, check=True, timeout=20,
    )
    return json.loads(done.stdout)
