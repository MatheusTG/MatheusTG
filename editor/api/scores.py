import players
import ranking
from web import Handler, connect, cookie, now


class handler(Handler):
    max_body = 2 * 1024 * 1024  # a long run played with a finger has many moves

    @property
    def player(self):
        return players.from_cookie(self.cookies["player"], now()) if "player" in self.cookies else None

    def do_GET(self):
        with connect() as db:
            self.show(db)

    def show(self, db, **more):
        me = self.player
        account = me and me.account
        is_owner = self.is_owner

        def describe(row):
            number = row.pop("account")
            return row | {"mine": number == account} | ({"account": number} if is_owner else {})

        self.reply_json(200, {
            "me": me and me.name,
            "ticket": players.create_ticket(now()),
            "daily": players.create_daily(now()),
            "today": [describe(row) for row in ranking.best_of_day(db, ranking.day_of(now()), account)],
            "all": [describe(row) for row in ranking.best(db, account)],
            "week": [describe(row) for row in ranking.best(db, account, ranking.week_of(now()))],
        } | more)

    def post(self, body):
        match body:
            case {"ticket": str(ticket), "log": list(log), "score": int(score)}:
                seed, age = players.open_ticket(ticket, now())
                self.receive(seed, age, log, score)
            case {"daily": str(ticket), "log": list(log), "score": int(score)}:
                seed, age, day = players.open_daily(ticket, now())
                self.receive(seed, age, log, score, day)
            case {"block": int(account)} if self.is_owner:
                with connect() as db:
                    ranking.block(db, account)
                    self.show(db)
            case {"sign_out": True}:
                self.sign_out()
            case {"forget": True} if self.player:
                with connect() as db:
                    ranking.forget(db, self.player.account)
                self.sign_out()
            case _:
                raise ValueError("unknown request")

    def sign_out(self):
        self.reply(204, headers=[("Set-Cookie", cookie("player", "", 0))])

    def receive(self, seed, age, log, score, day=None):
        player = self.player
        if not player:
            self.reply_json(401, {"error": "sign in first"})
            return
        try:
            with connect() as db:  # in a transaction of its own, so a wrong run also counts
                may_send = ranking.knock(db, player, now())
        except ranking.TooSoon:
            self.reply_json(429, {"error": "too many runs"})
            return
        if not may_send:
            self.reply_json(403, {"error": "this account can't enter the ranking"})
            return
        result = players.replay(seed, log, day and day.weekday())
        if result is None or result["seconds"] > age + players.SLACK:
            raise ValueError("nobody could have played this run")
        if result["score"] != score:  # the page was open since before the rules changed
            self.reply_json(409, {"error": "the game has changed"})
            return
        with connect() as db:
            if day:
                ranking.save_daily(db, player, day, result, now())
            else:
                ranking.save(db, player, seed, result, now())
            self.show(db)
