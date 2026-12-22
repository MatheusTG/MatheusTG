from dataclasses import dataclass, field
from datetime import timedelta
from enum import StrEnum


class Access(StrEnum):
    BLOCKED = "blocked"
    REVIEW = "review"
    FREE = "free"


class EditRefused(Exception):
    pass


@dataclass(frozen=True)
class Settings:
    visitors: bool = False
    duration: timedelta = timedelta(hours=1)
    access: dict[str, Access] = field(default_factory=dict)

    def access_to(self, item):
        return self.access.get(item, Access.BLOCKED)


def needs_review(changes, settings):
    if not settings.visitors:
        raise EditRefused("visitors can't edit right now")
    if not changes:
        raise EditRefused("nothing to change")
    access = {settings.access_to(item) for item in changes}
    if Access.BLOCKED in access:
        raise EditRefused("this item is blocked")
    return Access.REVIEW in access
