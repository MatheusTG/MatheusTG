from datetime import timedelta

from psycopg.rows import class_row, dict_row
from psycopg.types.json import Jsonb

import pieces
import rules
import texts
from rules import Access, Edit, EditRefused, Settings


def read_profile(db):
    rows = db.execute("select name, value from items where value is not null")
    return dict(rows.fetchall())


def save_items(db, items):
    pieces.check(items)
    db.cursor().executemany(
        """
        insert into items (name, value) values (%s, %s)
        on conflict (name) do update set value = excluded.value
        """,
        [(name, Jsonb(value)) for name, value in items.items()],
    )


def read_settings(db):
    settings = db.cursor(row_factory=dict_row).execute(
        "select visitors, duration, hourly_limit, blocked_words from settings"
    )
    access = db.execute("select name, access from items").fetchall()
    return Settings(**settings.fetchone(), access={name: Access(level) for name, level in access})


def set_visitors(db, allowed):
    db.execute("update settings set visitors = %s", [allowed])


def set_duration(db, duration):
    db.execute("update settings set duration = %s", [duration])


def set_hourly_limit(db, limit):
    db.execute("update settings set hourly_limit = %s", [limit])


def set_blocked_words(db, words):
    normalized = {texts.normalize(word) for word in words} - {""}
    db.execute("update settings set blocked_words = %s", [sorted(normalized)])


def set_access(db, item, access):
    db.execute(
        """
        insert into items (name, access) values (%s, %s)
        on conflict (name) do update set access = excluded.access
        """,
        [item, access],
    )


def submit(db, changes, now, sender, author="", show_author=False, message=""):
    settings = read_settings(db)
    pending = rules.needs_review(changes, settings)
    pieces.check(changes)
    texts.check(changes, author, message, settings.blocked_words)
    check_limit(db, sender, settings.hourly_limit, now)
    return db.cursor(row_factory=dict_row).execute(
        """
        insert into edits
            (changes, author, show_author, sender, message, status, sent_at, live_at, duration)
        values (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        returning id, status
        """,
        [
            Jsonb(changes), author, show_author, sender, message,
            "pending" if pending else "live", now, None if pending else now, settings.duration,
        ],
    ).fetchone()


def forget_senders(db, now):
    """The limit only looks at the last hour, so older codes have no use."""
    db.execute("update edits set sender = null where sent_at <= %s", [now - timedelta(hours=1)])


def check_limit(db, sender, limit, now):
    forget_senders(db, now)
    recent = db.execute(
        "select count(*) from edits where sender = %s", [sender]
    ).fetchone()[0]
    if recent >= limit:
        raise EditRefused("too many edits, try again later")


def approve(db, edit_id, now):
    db.execute(
        "update edits set status = 'live', live_at = %s where id = %s and status = 'pending'",
        [now, edit_id],
    )


def remove(db, edit_id):
    db.execute("update edits set status = 'removed' where id = %s", [edit_id])


def take_down(db, items, now):
    """Removes what is on air over these items, so that the owner's version shows."""
    db.execute(
        """
        update edits set status = 'removed'
        where status = 'live' and live_at + duration > %s and changes ?| %s
        """,
        [now, list(items)],
    )


def history(db):
    """For the owner only: includes the private messages."""
    edits = db.cursor(row_factory=dict_row).execute("select * from edits order by id desc")
    return edits.fetchall()


def on_air(db, now):
    edits = db.cursor(row_factory=class_row(Edit)).execute(
        """
        select id, changes, live_at, duration, author, show_author
        from edits where status = 'live' order by live_at, id
        """
    )
    return rules.on_air(read_profile(db), edits, read_settings(db), now)
