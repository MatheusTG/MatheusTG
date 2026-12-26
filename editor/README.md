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
- `api/scores.py`: the ranking of the game. The server chooses the seed of each run, and a score only
  counts after `api/replay.js` plays the run again with the rules of the game
- `players.py` and `ranking.py`: who plays, with a GitHub account, and the best run of each player in
  each week. The `ranking` piece shows the first five in the profile. In the
  challenge of the day everyone gets the same seed, with a ranking of its own, and each day of the
  week has a rule, in `TWISTS`. The owner can remove a player, in the scores of the game
- `package.json`: tells Node how to read the JavaScript files; nothing is installed
- `web.py`: what the addresses share
- `public/`: the page of the editor, for visitors and for the owner, who can see how an edit would
  look before approving it
- `public/play.html` and `public/play/`: Data Keeper, a game that runs in the browser. `rules.js` is
  the whole game without a screen: the same seed and inputs always give the same run,
  and `texts.js` has every text in English and Portuguese. `campaign.js` has the 25 stages of the
  campaign, `story.js` their texts and `map.js` their screens; its progress stays in the browser
- `public/play/manifest.json`, `public/play/install.js` and `public/play-worker.js`: the game as an
  app that can be installed from the browser and played without internet. A new file of the game also
  goes in the list of `play-worker.js`

Create the tables once with `psql "$DATABASE_URL" -f schema.sql`. The server reads:

- `DATABASE_URL`: address of the Postgres database
- `VISITOR_KEY`: any long random text; it turns the address of a visitor into a code, used to limit
  edits and erased within a day
- `SESSION_KEY`: another long random text, which signs the session of the owner, the players of the game and
  their runs; changing it signs everyone out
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

## Publishing the game on Google Play

Not done yet, but the installable game is already what the store needs: the Android app is only a
shell that opens it, a Trusted Web Activity, so changes to the game don't need a new version of the app.

1. Create the developer account, confirm who you are, and check the rules for new accounts, such as
   how many testers they need and for how long.
2. Outside this repository, run `npx @bubblewrap/cli init --manifest <address>/play/manifest.json` and
   then `npx @bubblewrap/cli build`. It makes the file for the store and the key that signs it.
   Keep the key and its password safe, with a copy, and never in a repository.
3. Send the file to Play and copy, from its app signing page, the SHA-256 of the key that Play uses.
   Put it in `public/.well-known/assetlinks.json`, or the app shows the address bar of the browser.
4. Write a privacy policy, because the ranking stores the GitHub username, and fill in the store page.

Don't change the address of the site, nor `id`, `start_url` and `scope` in the manifest, after people
install the game: the progress of the campaign stays in the browser, tied to that address.

## Tests

Run them inside this folder. They need Node and a Postgres database, where they create and drop a schema
called `editor_test`.

```sh
pip install "psycopg[binary]" pytest
TEST_DATABASE_URL=postgresql://localhost/postgres pytest
node --test tests/*.test.mjs
```
