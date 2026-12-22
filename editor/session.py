"""The owner stays signed in with a cookie that only this server can create."""

import hmac
import os
from datetime import timedelta

LASTS = timedelta(days=30)


def create(now):
    end = str(int((now + LASTS).timestamp()))
    return f"{end}.{signature(end)}"


def is_valid(session, now):
    end, _, given = session.partition(".")
    return hmac.compare_digest(given.encode(), signature(end).encode()) and (
        now.timestamp() < int(end)
    )


def signature(end):
    key = os.environ["SESSION_KEY"]
    if not key:
        raise RuntimeError("SESSION_KEY is empty, so anyone could create a session")
    return hmac.new(key.encode(), end.encode(), "sha256").hexdigest()
