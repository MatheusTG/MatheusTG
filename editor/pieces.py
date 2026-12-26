import re
from collections.abc import Callable
from dataclasses import asdict, dataclass, field

from drawings import (
    about,
    banner,
    button,
    charts,
    divider,
    edit,
    journey,
    now,
    play,
    ranking,
    repos,
    signature,
    stats,
    title,
    toolkit,
)
from drawings.svg import EMPTY
from rules import EditRefused

SLOTS = 16
LINK_LIMIT = 300
REPO = r"(?!\.{1,2}$)[a-zA-Z0-9._-]{1,100}"
PROFILE_URL = "https://github.com/MatheusTG"
EDITOR_URL = "https://matheustg-readme.vercel.app"
LINK = r"(https://[a-zA-Z0-9.-]+([/?#][!-~]*)?|mailto:[a-zA-Z0-9.+_-]+@[a-zA-Z0-9.-]+)?"


@dataclass(frozen=True)
class Text:
    default: str
    limit: int

    def accepts(self, value):
        # control characters would make the SVG invalid
        return isinstance(value, str) and len(value) <= self.limit and value.isprintable()


@dataclass(frozen=True)
class One:
    """One of the choices, which are names and how the editor shows them."""

    default: str
    choices: dict[str, str]

    def accepts(self, value):
        return isinstance(value, str) and value in self.choices


@dataclass(frozen=True)
class Some:
    """Some of the choices, in the order of the list."""

    default: list[str]
    choices: dict[str, str]
    at_least: int = 0
    at_most: int | None = None
    orders: dict[str, list[str]] = field(default_factory=dict)  # ready for the editor to show

    def accepts(self, value):
        return (
            isinstance(value, list)
            and all(isinstance(name, str) and name in self.choices for name in value)
            and self.at_least <= len(value) == len(set(value))
            and (self.at_most is None or len(value) <= self.at_most)
        )


@dataclass(frozen=True)
class Each:
    """One of the choices for each name. A name that is not in the value keeps its default."""

    default: dict[str, str]
    choices: dict[str, str]

    def accepts(self, value):
        return isinstance(value, dict) and all(
            name in self.default and isinstance(choice, str) and choice in self.choices
            for name, choice in value.items()
        )


@dataclass(frozen=True)
class Texts:
    """A text for each name."""

    default: dict[str, str]
    limit: int

    def accepts(self, value):
        text = Text("", self.limit)
        return isinstance(value, dict) and all(
            name in self.default and text.accepts(content) for name, content in value.items()
        )


@dataclass(frozen=True)
class NewRepos:
    """Names of repositories that the daily update will look for."""

    default: list[str]
    at_most: int

    def accepts(self, value):
        return (
            isinstance(value, list)
            and len(value) <= self.at_most
            and all(isinstance(name, str) and re.fullmatch(REPO, name) for name in value)
            and len(value) == len(set(value))
        )


@dataclass(frozen=True)
class Design:
    draw: Callable
    hides: tuple[str, ...] = ()  # texts of the piece that have no place in this design


@dataclass(frozen=True)
class Piece:
    group: str  # where it is in the catalog
    designs: dict[str, Design]  # the first one is the default; all of them share the texts
    options: dict[str, Text | Texts | One | Some | Each | NewRepos]
    link: str = PROFILE_URL
    private: tuple[str, ...] = ()  # options that aren't drawn and can't be open to visitors
    signed: bool = False  # drawn with the name of the last editor and the time left
    ranked: bool = False  # drawn with the first places of the game


BUTTONS = {
    "pill": Design(button.pill),
    "filled": Design(button.filled),
    "underlined": Design(button.underlined),
}
LISTED = {repo["name"]: repo for repo in repos.REPOS}
FIRST = [name for name in repos.FIRST if name in LISTED]
TITLES = {
    "underlined": Design(title.underlined),
    "centered": Design(title.centered),
    "bars": Design(title.bars),
}

PIECES = {
    "banner": Piece(
        "Introduction",
        {
            "threads": Design(banner.draw),
            **{name: Design(draw) for name, draw in banner.STORIES.items()},
        },
        {
            "name": Text("Matheus Teodoro", 16),
            "role": Text("Data Science & Data Quality", 36),
            "tagline": Text("High-performance data processing · CS @ UTFPR", 52),
        },
    ),
    "about": Piece(
        "Introduction",
        {"panel": Design(about.draw)},
        {
            "intro": Text(
                "I build tools that find errors in data. I’m a Computer Science student at UTFPR, "
                "with research on data quality and experience in web and mobile products.",
                160,
            ),
            "more": Text(
                "I like the whole path: understanding messy data, making the analysis fast, and "
                "turning it into something people can use.",
                125,
            ),
        },
    ),
    "linkedin": Piece(
        "Links",
        BUTTONS,
        {"label": Text("LinkedIn", 14)},
        link="https://www.linkedin.com/in/matheus-teodoro-garcia",
    ),
    "email": Piece(
        "Links",
        BUTTONS,
        {"label": Text("Email", 14)},
        link="mailto:matheusteodorogarcia@gmail.com",
    ),
    "lattes": Piece("Links", BUTTONS, {"label": Text("Lattes", 14)}),
    "edit": Piece(
        "Links",
        {
            "expand": Design(edit.expand, hides=("note",)),
            "shine": Design(edit.shine, hides=("note",)),
            "typing": Design(edit.typing),
            "terminal": Design(edit.terminal),
            "query": Design(edit.query),
            "diff": Design(edit.diff),
            "words": Design(edit.words, hides=("note",)),
            **{name: Design(look.draw, hides=("note",)) for name, look in BUTTONS.items()},
        },
        {
            "label": Text("Edit this README", 20),
            "note": Text("Make this page yours", 50),
        },
        link=EDITOR_URL,
    ),
    "play": Piece(
        "Links",
        {"robot": Design(play.robot), **BUTTONS},
        {"label": Text("Play", 14)},
        link=f"{EDITOR_URL}/play.html",
    ),
    "now": Piece(
        "Content",
        {"cards": Design(now.draw)},
        {
            "research": Text("Finding the rules a table should obey", 38),
            "learning": Text("Machine learning", 20),
        },
    ),
    "toolkit": Piece(
        "Content",
        {
            "query": Design(toolkit.draw),
            "highlights": Design(toolkit.highlights, hides=("source", "target")),
            "blocks": Design(toolkit.blocks, hides=("source", "target")),
            "filter": Design(toolkit.filtered, hides=("source", "target")),
        },
        {"source": Text("idea", 12), "target": Text("product", 12)},
    ),
    "stats": Piece(
        "Content",
        {
            "article": Design(stats.draw),
            "notebook": Design(charts.notebook),
            "console": Design(charts.console),
            "spiral": Design(charts.spiral),
            "panel": Design(charts.panel),
            "describe": Design(charts.describe),
        },
        {},
    ),
    "repos": Piece(
        "Content",
        {"table": Design(repos.draw), "cards": Design(repos.cards)},
        {
            "title": Text("Repositories", 30),
            "shown": Some(
                FIRST,
                # the same order every day, whatever the last commits are
                {name: name for name in [*FIRST, *sorted(LISTED.keys() - FIRST)]},
                at_least=1,
                orders={
                    sort: [repo["name"] for repo in repos.in_order(sort)]
                    for sort in repos.SORTS if sort != "manual"
                },
            ),
            "sort": One("last_commit", {sort: name for sort, (name, _) in repos.SORTS.items()}),
            "columns": Some(
                list(repos.COLUMNS), {name: column.name for name, column in repos.COLUMNS.items()}
            ),
            "status": Each(
                {name: repo["status"] for name, repo in LISTED.items()},
                {status: status for status in repos.STATUSES},
            ),
            "descriptions": Texts(dict.fromkeys(LISTED, ""), 80),
            "undescribed": Some([], {name: name for name in LISTED}),
            "featured": Some([], {name: name for name in LISTED}, at_most=3),
            "added": NewRepos([], 10),
        },
        private=("added",),
    ),
    "ranking": Piece(
        "Content",
        {"table": Design(ranking.table), "podium": Design(ranking.podium)},
        {
            "title": Text("Can you beat them?", 24),
            "invite": Text("This place is yours", 22),
            "period": One("all", {"all": "All time", "week": "This week"}),
        },
        link=f"{EDITOR_URL}/play.html",
        ranked=True,
    ),
    "journey": Piece("Content", {"timeline": Design(journey.draw)}, {}),
    "divider": Piece(
        "Details",
        {
            "progress-bar": Design(divider.progress_bar),
            "thread": Design(divider.thread, hides=("label",)),
            "distributions": Design(divider.distributions, hides=("label",)),
            "ruler": Design(divider.ruler, hides=("label",)),
        },
        {"label": Text("reading rows", 14)},
    ),
    "toolkit-title": Piece("Titles", TITLES, {"text": Text("Toolkit", 26)}),
    "stats-title": Piece("Titles", TITLES, {"text": Text("My GitHub, as a dataset", 26)}),
    "journey-title": Piece("Titles", TITLES, {"text": Text("Journey", 26)}),
    "signature": Piece("Details", {"line": Design(signature.draw)}, {}, signed=True),
}


def catalog():
    return {
        name: {
            "group": piece.group,
            "designs": {design: {"hides": look.hides} for design, look in piece.designs.items()},
            "options": {option: asdict(text) for option, text in piece.options.items()}
            | {
                "link": {"default": piece.link, "limit": LINK_LIMIT},
                "design": {"default": next(iter(piece.designs))},
            },
        }
        for name, piece in PIECES.items()
    }


def item_names():
    """What visitors may be allowed to change."""
    options = [
        f"{name}.{option}" for name, piece in PIECES.items()
        for option in piece.options if option not in piece.private
    ]
    shared = [f"{name}.{option}" for name in PIECES for option in ("design", "link")]
    return ["order", *options, *shared]


def check(items):
    """Items are "order", the list of pieces from top to bottom, or "piece.option"."""
    for item, value in items.items():
        if not (is_order(value) if item == "order" else is_option(item, value)):
            raise EditRefused(f"invalid value for {item}")


def is_order(value):
    return (
        isinstance(value, list)
        and len(value) <= SLOTS
        and all(isinstance(name, str) and name in PIECES for name in value)
    )


def is_option(item, value):
    name, _, option = item.partition(".")
    if name not in PIECES:
        return False
    if option == "link":
        return is_link(value)
    if option == "design":
        return isinstance(value, str) and value in PIECES[name].designs
    return option in PIECES[name].options and PIECES[name].options[option].accepts(value)


def is_link(value):
    # it goes into an HTTP header, so only visible ASCII
    return (
        isinstance(value, str)
        and len(value) <= LINK_LIMIT
        and re.fullmatch(LINK, value) is not None
    )


def piece_in(items, slot):
    order = items.get("order", [])
    return order[slot - 1] if slot <= len(order) else None


def link(items, slot):
    name = piece_in(items, slot)
    if name is None:
        return PROFILE_URL
    return items.get(f"{name}.link") or PIECES[name].link


def design(items, name):
    """The default one takes the place of a design that no longer exists."""
    designs = PIECES[name].designs
    return designs.get(items.get(f"{name}.design")) or next(iter(designs.values()))


def ranking_period(items, slot):
    """Which places of the game the piece in this slot shows, or None if it doesn't show any."""
    name = piece_in(items, slot)
    if name is None or not PIECES[name].ranked:
        return None
    return items.get(f"{name}.period", PIECES[name].options["period"].default)


def render(items, slot, theme, phone=False, author="", left=None, places=()):
    name = piece_in(items, slot)
    if name is None:
        return EMPTY
    piece = PIECES[name]
    look = design(items, name)
    options = {
        option: items.get(f"{name}.{option}", text.default)
        for option, text in piece.options.items()
        if option not in look.hides and option not in piece.private
    }
    if piece.signed:
        options |= {"author": author, "left": left}
    if piece.ranked:
        options["places"] = places
    return look.draw(theme, phone, **options)
