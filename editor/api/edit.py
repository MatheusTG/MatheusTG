import notices
import storage
from web import Handler, connect, now


class handler(Handler):
    def post(self, body):
        match body:
            case {
                "changes": dict(changes),
                "author": str(author),
                "show_author": bool(show_author),
                "message": str(message),
            }:
                with connect() as db:
                    edit = storage.submit(
                        db, changes, now(), self.visitor, author, show_author, message
                    )
                if edit["status"] == "pending":
                    notices.tell_owner(changes, author, message)
                self.reply_json(201, {"id": edit["id"], "status": edit["status"]})
            case _:
                raise ValueError("unknown edit")
