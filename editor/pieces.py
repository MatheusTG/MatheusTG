from collections.abc import Callable
from dataclasses import dataclass

import banner
from rules import EditRefused

SLOTS = 12
THEMES = ("dark", "light")
EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'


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


PIECES = {
    "banner": Piece(
        banner.draw,
        {
            "name": Text("Matheus Teodoro", 16),
            "role": Text("Data Science & Data Quality", 36),
            "tagline": Text("High-performance data processing · CS @ UTFPR", 52),
        },
    ),
}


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
    if name not in PIECES or option not in PIECES[name].options:
        return False
    return PIECES[name].options[option].accepts(value)


def render(items, slot, theme):
    order = items.get("order", [])
    if slot > len(order):
        return EMPTY
    name = order[slot - 1]
    piece = PIECES[name]
    options = {
        option: items.get(f"{name}.{option}", text.default)
        for option, text in piece.options.items()
    }
    return piece.draw(theme, **options)
