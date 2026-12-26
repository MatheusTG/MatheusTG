# README editor

An online editor for this profile. The owner builds the README from pieces, and
visitors can change what the owner allows, for a limited time. No edit becomes a commit.

Each item is `blocked`, `review` (waits for the owner) or `free`. A new edit builds on the one that
is on air and restarts the clock; when the time is up, the owner's version comes back.

- `rules.py`: who can change what, and what is on air at a given time
- `storage.py` and `schema.sql`: profile, permissions, settings and edits, in Postgres
- `texts.py`: limits and blocked words for what visitors write; the list of words is a setting
- `pieces.py`: the pieces, the designs of each one, the values it accepts and what each slot draws
- `drawings/`: one file for each piece, and `svg.py` with what they share, like colors and fonts.
  The banner also tells stories, in `typo.py`, `bug.py` and `laptop.py`, all made with `story.py`
- `repos.json`: the repositories of the table. `collect_repos.py` updates the commits and the pull
  requests every day, and brings the repositories that the owner added in the editor. In the editor the owner also chooses which ones show, their order,
  status and descriptions, and a new one only shows up in the profile after being chosen there
- `count_code.py`: counts, in the Git history, the lines of code that the owner added and the test
  files; the history is downloaded in the GitHub Action and erased at the end
- `stats.json`: the GitHub numbers, which `collect.py` updates every day in a GitHub Action
- `api/slot.py`: the image of a slot, from 1 to 16, as in `/api/slot?n=1&theme=dark`;
  `&phone=1` asks for the narrow version
- `api/link.py`: sends whoever clicks a slot to its link, as in `/api/link?n=1`
- `api/readme.py`: what the editor needs to open: what is on air, the pieces and the permissions
- `api/edit.py`: receives the edit of a visitor
- `api/owner.py`: history, private messages, approvals and settings, for the owner only
- `api/owned.py`: the names of the owner's repositories, to choose one to add
- `api/preview.py`: draws a draft before it is published
- `api/login.py` and `api/logout.py`: the owner signs in with GitHub, and only that account gets in
- `session.py`: the cookie that keeps the owner signed in for 30 days
- `notices.py`: emails the owner when an edit waits for approval
- `api/clean.py`: erases the codes of old visitors; `vercel.json` has it called every day
- `game.py`: asks Data Keeper, a game with its own site and repository, who the first places are, for the
  `ranking` piece. The last answer stays in the database, for when the game is off
- `public/play.html`, `public/moved.js` and `public/play-worker.js`: the old address of the game. They
  take the player to the new one, with the progress kept in the browser
- `package.json`: tells Node how to read the JavaScript files; nothing is installed
- `web.py`: what the addresses share
- `public/`: the page of the editor, for visitors and for the owner, who can see how an edit would
  look before approving it

Create the tables once with `psql "$DATABASE_URL" -f schema.sql`. The server reads:

- `DATABASE_URL`: address of the Postgres database
- `VISITOR_KEY`: any long random text; it turns the address of a visitor into a code, used to limit
  edits and erased within a day
- `SESSION_KEY`: another long random text, which signs the session of the owner; changing it signs
  the owner out everywhere
- `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`: from an OAuth app created in GitHub's settings, with
  `<address of the editor>/api/login` as its callback URL

To choose the repositories from a list, instead of typing their names, it also reads:

- `LIST_TOKEN`: a fine-grained GitHub token for all the repositories, with `Metadata: Read-only` and
  nothing else, so it sees the names and no code

To receive the emails, it also reads:

- `RESEND_API_KEY`: from a [Resend](https://resend.com) account; without it, no email is sent
- `OWNER_EMAIL`: where they go, which must be the address of that account

`python dev.py` runs everything on <http://localhost:8000>.

Once it is online, `python readme_block.py <address of the editor>` prints the block that goes in the
profile's README. It never changes after that: the pieces do.

## Adding a design

Write a function in the file of the piece, in `drawings/`, that takes `theme`, `phone` and the texts
of the piece. Then give it a name in the `designs` of that piece, in `pieces.py`, and it shows up in
the catalog. If it has no place for one of the texts, say so with `hides`.

## Tests

Run them inside this folder. They need a Postgres database, where they create and drop a schema
called `editor_test`.

```sh
pip install "psycopg[binary]" pytest
TEST_DATABASE_URL=postgresql://localhost/postgres pytest
node --test tests/*.test.mjs
```
