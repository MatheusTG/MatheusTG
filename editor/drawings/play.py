"""The button that leads to the game, with a small scene of it that other pieces also use."""

from drawings.svg import Picture

INK, WHITE, SCREEN, EYES = "#1c0810", "#ffffff", "#0b3b40", "#7ff0e2"
RED, YELLOW = "#d8324a", "#f3c64e"
CENTER, PACE = "transform-box:fill-box;transform-origin:center;", "animation-timing-function:"
SECONDS = 5


def robot(theme, phone, label):
    if phone:  # there is only room for the robot beside the button of the editor
        width = round(44 + len(label) * 7.5)
        p = Picture(width, 30, theme, label)
        p.box(1, 1, width - 2, 28, 14)
        keeper(p, 11)
        p.text(35, 20, 14.5, label, "ink", 600)
        return p.svg()
    width = round(84 + len(label) * 8.3)
    p = Picture(width, 30, theme, label)
    p.box(1, 1, width - 2, 28, 14)
    scene(p)
    p.text(71, 20, 14.5, label, "ink", 600)
    return p.svg()


def scene(p):
    """The robot shoots at a NULL, from 13 to 64 in a row 30 high."""
    keeper(p, 13)
    shot = p.animate(
        "0%,14%{transform:translateX(0);opacity:0}15%{transform:translateX(0);opacity:1}"
        "24%{transform:translateX(11px);opacity:1}25%,100%{transform:translateX(11px);opacity:0}",
        SECONDS, "opacity:0",
    )
    p.rect(35, 13, 6, 3.5, YELLOW, 1.7, extra=shot)
    hit = p.animate(
        "0%,24%{transform:scale(1)}28%{transform:scale(1.2)}34%,68%{transform:scale(0)}"
        "76%,100%{transform:scale(1)}",
        SECONDS, f"{CENTER}{PACE}ease-out",
    )
    p.add(f"<g {hit}>")
    null(p, 48)
    p.add("</g>")
    points = p.animate(
        "0%,30%{transform:translateY(3px);opacity:0}38%,56%{transform:translateY(0);opacity:1}"
        "64%,100%{transform:translateY(-3px);opacity:0}",
        SECONDS, "opacity:0",
    )
    p.add(f"<g {points}>")
    p.text(56, 19, 11.5, "+10", "cyan", 700, "middle")
    p.add("</g>")


def keeper(p, x):
    """The robot of the game, 18 wide."""
    p.path(f"M{x + 8} 8v-3", p.colors["mute"], 1.5)
    p.dot(x + 8, 4.5, 1.8, "coral")
    outlined(p, x + 2, 17, 14, 8.5, 3)
    outlined(p, x, 7, 18, 12, 4.5)
    p.rect(x + 3.5, 10, 13, 6.5, SCREEN, 2.5)
    blink = p.animate(
        "0%,44%,50%,100%{transform:scaleY(1)}47%{transform:scaleY(.1)}", SECONDS, CENTER,
    )
    p.add(f"<g {blink}>")
    p.rect(x + 7, 11.5, 2.4, 3.5, EYES)
    p.rect(x + 12, 11.5, 2.4, 3.5, EYES)
    p.add("</g>")


def outlined(p, x, y, width, height, radius):
    p.add(
        f'<rect x="{x:g}" y="{y:g}" width="{width:g}" height="{height:g}" rx="{radius:g}" '
        f'fill="{WHITE}" stroke="{INK}" stroke-width="1.3"/>'
    )


def null(p, x):
    """An enemy of the game, 16 wide."""
    p.path(
        f"M{x} 23v-8a8 8 0 0 1 16 0v8q-2 2.5 -4 0q-2 -2.5 -4 0q-2 2.5 -4 0q-2 -2.5 -4 0Z",
        INK, 1.3, RED,
    )
    for eye in (x + 5, x + 11):
        p.add(f'<circle cx="{eye}" cy="14" r="2.5" fill="{WHITE}"/>')
        p.add(f'<circle cx="{eye - 0.6:g}" cy="14.4" r="1.2" fill="{INK}"/>')
