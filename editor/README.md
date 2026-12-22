# README editor

Server side of an online editor for this profile. The owner builds the README from pieces, and
visitors can change what the owner allows, for a limited time. No edit becomes a commit.

Each item is `blocked`, `review` (waits for the owner) or `free`. A new edit builds on the one that
is on air and restarts the clock; when the time is up, the owner's version comes back.

- `rules.py`: who can change what, and what is on air at a given time
- `storage.py` and `schema.sql`: profile, permissions, settings and edits, in Postgres
- `texts.py`: limits and blocked words for what visitors write; the list of words is a setting
- `pieces.py`: the pieces, the values each one accepts and what each slot draws
- `svg.py`: what the drawings share, like colors and the fonts in `fonts/`
- `banner.py` and `scenes.py`: the animated banner
- `signature.py`: the name of the last editor, for those who chose to show it
- `api/slot.py`: the image of a slot, from 1 to 12, as in `/api/slot?n=1&theme=dark`;
  `&phone=1` asks for the narrow version
- `api/link.py`: sends whoever clicks a slot to its link, as in `/api/link?n=1`
- `web.py`: what the addresses share

The server reads the database address from `DATABASE_URL`. Create the tables once with
`psql "$DATABASE_URL" -f schema.sql`.

## Tests

Run them inside this folder. They need a Postgres database, where they create and drop a schema
called `editor_test`.

```sh
pip install "psycopg[binary]" pytest
TEST_DATABASE_URL=postgresql://localhost/postgres pytest
```
