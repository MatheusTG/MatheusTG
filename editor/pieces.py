import re
from collections.abc import Callable
from dataclasses import asdict, dataclass

from drawings import (
    about,
    banner,
    button,
    divider,
    edit,
    journey,
    now,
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
class Design:
    draw: Callable
    hides: tuple[str, ...] = ()  # texts of the piece that have no place in this design


@dataclass(frozen=True)
class Piece:
    group: str  # where it is in the catalog
    designs: dict[str, Design]  # the first one is the default; all of them share the texts
    options: dict[str, Text]
    link: str = PROFILE_URL
    signed: bool = False  # drawn with the name of the last editor and the time left


BUTTONS = {
    "pill": Design(button.pill),
    "filled": Design(button.filled),
    "underlined": Design(button.underlined),
}
TITLES = {
    "underlined": Design(title.underlined),
    "centered": Design(title.centered),
    "bars": Design(title.bars),
}

PIECES = {
    "banner": Piece(
        "Introduction",
        {"threads": Design(banner.draw)},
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
                "I’m a Computer Science student at UTFPR, heading into data science from two "
                "sides: research on data quality and 16 months building web and mobile products.",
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
        {"query": Design(toolkit.draw)},
        {"source": Text("idea", 12), "target": Text("product", 12)},
    ),
    "stats": Piece("Content", {"article": Design(stats.draw)}, {}),
    "repos": Piece("Content", {"table": Design(repos.draw)}, {}),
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
    options = [f"{name}.{option}" for name in PIECES for option in PIECES[name].options]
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


def render(items, slot, theme, phone=False, author="", left=None):
    name = piece_in(items, slot)
    if name is None:
        return EMPTY
    piece = PIECES[name]
    look = design(items, name)
    options = {
        option: items.get(f"{name}.{option}", text.default)
        for option, text in piece.options.items()
        if option not in look.hides
    }
    if piece.signed:
        options |= {"author": author, "left": left}
    return look.draw(theme, phone, **options)
