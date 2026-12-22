import re
from collections.abc import Callable
from dataclasses import asdict, dataclass

from drawings import (
    about,
    banner,
    button,
    divider,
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
LINK = r"(https://[a-zA-Z0-9.-]+([/?#][!-~]*)?|mailto:[a-zA-Z0-9.+_-]+@[a-zA-Z0-9.-]+)?"


@dataclass(frozen=True)
class Text:
    default: str
    limit: int

    def accepts(self, value):
        # control characters would make the SVG invalid
        return isinstance(value, str) and len(value) <= self.limit and value.isprintable()


@dataclass(frozen=True)
class Piece:
    draw: Callable
    options: dict[str, Text]
    link: str = PROFILE_URL
    signed: bool = False  # drawn with the name of the last editor


PIECES = {
    "banner": Piece(
        banner.draw,
        {
            "name": Text("Matheus Teodoro", 16),
            "role": Text("Data Science & Data Quality", 36),
            "tagline": Text("High-performance data processing · CS @ UTFPR", 52),
        },
    ),
    "about": Piece(
        about.draw,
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
        button.draw,
        {"label": Text("LinkedIn", 14)},
        link="https://www.linkedin.com/in/matheus-teodoro-garcia",
    ),
    "email": Piece(
        button.draw, {"label": Text("Email", 14)}, link="mailto:matheusteodorogarcia@gmail.com"
    ),
    "lattes": Piece(button.draw, {"label": Text("Lattes", 14)}),
    "now": Piece(
        now.draw,
        {
            "research": Text("Finding the rules a table should obey", 38),
            "learning": Text("Machine learning", 20),
        },
    ),
    "toolkit": Piece(
        toolkit.draw, {"source": Text("idea", 12), "target": Text("product", 12)}
    ),
    "stats": Piece(stats.draw, {}),
    "repos": Piece(repos.draw, {}),
    "journey": Piece(journey.draw, {}),
    "divider": Piece(divider.draw, {"label": Text("reading rows", 14)}),
    "toolkit-title": Piece(title.draw, {"text": Text("Toolkit", 26)}),
    "stats-title": Piece(title.draw, {"text": Text("My GitHub, as a dataset", 26)}),
    "journey-title": Piece(title.draw, {"text": Text("Journey", 26)}),
    "signature": Piece(signature.draw, {}, signed=True),
}


def catalog():
    return {
        name: {option: asdict(text) for option, text in piece.options.items()}
        | {"link": {"default": piece.link, "limit": LINK_LIMIT}}
        for name, piece in PIECES.items()
    }


def item_names():
    options = [f"{name}.{option}" for name in PIECES for option in PIECES[name].options]
    return ["order", *options, *(f"{name}.link" for name in PIECES)]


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


def render(items, slot, theme, phone=False, author=""):
    name = piece_in(items, slot)
    if name is None:
        return EMPTY
    piece = PIECES[name]
    options = {
        option: items.get(f"{name}.{option}", text.default)
        for option, text in piece.options.items()
    }
    if piece.signed:
        options["author"] = author
    return piece.draw(theme, phone, **options)
