from dataclasses import dataclass, field
from datetime import datetime, timedelta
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
    hourly_limit: int = 5
    blocked_words: list[str] = field(default_factory=list)
    access: dict[str, Access] = field(default_factory=dict)

    def access_to(self, item):
        return self.access.get(item, Access.BLOCKED)


@dataclass(frozen=True)
class Edit:
    changes: dict
    live_at: datetime
    duration: timedelta
    author: str = ""
    show_author: bool = False
    id: int | None = None


@dataclass(frozen=True)
class OnAir:
    items: dict
    author: str = ""
    until: datetime | None = None
    edit: int | None = None  # the last one

    def seconds_left(self, now):
        return self.until and (self.until - now).total_seconds()

    def expired(self, now):
        return self.until is not None and now >= self.until


def needs_review(changes, settings):
    if not settings.visitors:
        raise EditRefused("visitors can't edit right now")
    if not changes:
        raise EditRefused("nothing to change")
    access = {settings.access_to(item) for item in changes}
    if Access.BLOCKED in access:
        raise EditRefused("this item is blocked")
    return Access.REVIEW in access


def on_air(profile, edits, settings, now):
    """Expects the edits in the order they went live."""
    shown = OnAir(profile)
    if not settings.visitors:
        return shown
    for edit in edits:
        allowed = {
            item: value for item, value in edit.changes.items()
            if settings.access_to(item) != Access.BLOCKED
        }
        if not allowed:
            continue
        base = profile if shown.expired(edit.live_at) else shown.items
        shown = OnAir(
            items=base | allowed,
            author=edit.author if edit.show_author else "",
            until=edit.live_at + edit.duration,
            edit=edit.id,
        )
    return OnAir(profile) if shown.expired(now) else shown
