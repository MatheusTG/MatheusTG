from psycopg.types.json import Jsonb

from rules import Access, Settings


def read_profile(db):
    rows = db.execute("select name, value from items where value is not null")
    return dict(rows.fetchall())


def save_items(db, items):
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
