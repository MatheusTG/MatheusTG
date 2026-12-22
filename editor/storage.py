from psycopg.rows import class_row, dict_row
from psycopg.types.json import Jsonb

import pieces
import rules
from rules import Access, Edit, Settings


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
    visitors, duration = db.execute("select visitors, duration from settings").fetchone()
    access = db.execute("select name, access from items").fetchall()
    return Settings(visitors, duration, {name: Access(level) for name, level in access})


def set_visitors(db, allowed):
    db.execute("update settings set visitors = %s", [allowed])


def set_duration(db, duration):
    db.execute("update settings set duration = %s", [duration])


def set_access(db, item, access):
    db.execute(
        """
        insert into items (name, access) values (%s, %s)
        on conflict (name) do update set access = excluded.access
        """,
        [item, access],
    )


def submit(db, changes, now, author="", show_author=False, message=""):
    settings = read_settings(db)
    pending = rules.needs_review(changes, settings)
    pieces.check(changes)
    row = db.execute(
        """
        insert into edits
            (changes, author, show_author, message, status, sent_at, live_at, duration)
        values (%s, %s, %s, %s, %s, %s, %s, %s)
        returning id
        """,
        [
            Jsonb(changes), author, show_author, message,
            "pending" if pending else "live", now, None if pending else now, settings.duration,
        ],
    ).fetchone()
    return row[0]


def approve(db, edit_id, now):
    db.execute(
        "update edits set status = 'live', live_at = %s where id = %s and status = 'pending'",
        [now, edit_id],
    )


def remove(db, edit_id):
    db.execute("update edits set status = 'removed' where id = %s", [edit_id])


def history(db):
    """For the owner only: includes the private messages."""
    edits = db.cursor(row_factory=dict_row).execute("select * from edits order by id desc")
    return edits.fetchall()


def on_air(db, now):
    edits = db.cursor(row_factory=class_row(Edit)).execute(
        """
        select changes, live_at, duration, author, show_author
        from edits where status = 'live' order by live_at, id
        """
    )
    return rules.on_air(read_profile(db), edits, read_settings(db), now)
