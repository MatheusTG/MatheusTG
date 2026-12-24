"""Buttons that invite people to the editor: "expand" shares its row, the others fill one."""

from textwrap import shorten

from drawings.svg import MONO, Picture

ORIGIN, PACE = "transform-box:fill-box;transform-origin:", "animation-timing-function:"
LETTER = 0.6  # width of a letter of the monospaced font, for each unit of its size
WORDS = ("yours", "better", "weird")


def row(theme, phone, label, height=34):
    """The picture, where the button starts and how wide it is."""
    p = Picture(440 if phone else 880, height, theme, label)
    width = round(36 + len(label) * 8.3)
    return p, p.width - width - 1, width


def clip(p, x, width, height, radius):
    shape = f'<rect x="{x}" y="1" width="{width}" height="{height}" rx="{radius}"/>'
    p.define(f'<clipPath id="button">{shape}</clipPath>')


def shine(theme, phone, label):
    p, x, width = row(theme, phone, label)
    p.rect(x, 1, width, 32, "blue", 8)
    clip(p, x, width, 32, 8)
    sweep = p.animate(
        f"0%,55%{{transform:translateX(0)}}80%,100%{{transform:translateX({width + 90}px)}}", 6,
        f"{PACE}ease-in-out",
    )
    white = "soft" if theme == "light" else "ink"
    light = p.gradient((white, 0), (white, 0.6), (white, 0))
    beam = f'<path d="M{x - 60} 1h40l-14 32h-40Z" fill="{light}" {sweep}/>'
    p.add(f'<g clip-path="url(#button)">{beam}</g>')
    p.text(x + width / 2, 22, 14.5, label, "on-blue", 600, "middle")
    return p.svg()


def expand(theme, phone, label):
    # as high as the other links; narrow on a phone, to share its row with the button of the game
    width = round(40 + len(label) * 7.5 if phone else 56 + len(label) * 8.3)
    p = Picture(width + 2, 30, theme, label)
    x = p.width - width - 1
    p.box(x, 1, width, 28, 14)
    clip(p, x, width, 28, 14)
    middle = x + width - (12 if phone else 15)
    text = x + (12 if phone else 16)
    p.text(text, 20, 14.5, label, "ink", 600)
    size = width / 10
    grow = p.animate(
        f"0%,40%,92%,100%{{transform:scale(1)}}54%,78%{{transform:scale({size:.1f})}}", 7,
        f"{ORIGIN}center;{PACE}ease-in-out",
    )
    p.add(f'<g clip-path="url(#button)"><circle cx="{middle}" cy="15" r="{9 if phone else 10}" '
          f'fill="{p.colors["blue"]}" {grow}/></g>')
    light = p.animate("0%,43%,89%,100%{opacity:0}51%,81%{opacity:1}", 7, "opacity:0")
    p.add(f"<g {light}>")
    p.text(text, 20, 14.5, label, "on-blue", 600)
    p.add("</g>")
    point = p.animate(
        "0%,54%,66%,78%,100%{transform:translateX(0)}60%,72%{transform:translateX(3px)}", 7,
        f"{PACE}ease-in-out",
    )
    p.path(f"M{middle - 4.5} 15h8m-3.5 -3.5l3.5 3.5l-3.5 3.5", "on-blue", 1.7, extra=point)
    return p.svg()


def strip(theme, phone, label, height, button_y):
    """A box as wide as the README with the button inside, and the space left for a text."""
    p, x, width = row(theme, phone, label, height)
    p.box(1, 1, p.width - 2, height - 2, 10)
    p.rect(x - 9, button_y, width, 32, "blue", 8)
    p.text(x - 9 + width / 2, button_y + 21, 14.5, label, "on-blue", 600, "middle")
    return p, x - 50


def fit(text, room, size):
    letters = int(room / (size * LETTER))
    return shorten(text, letters, placeholder="…") or text[:letters]


def typed(p, x, y, size, pieces, start, end, seconds=9):
    """Types a line between two moments, in %, and erases it when the animation ends."""
    p.colored_text(x, y, size, pieces, font=MONO)
    letters = max(sum(len(content) for content, _ in pieces), 1)
    length = letters * size * LETTER
    steps = f"{PACE}steps({letters})"
    hide = p.animate(
        f"0%,{start}%,100%{{transform:scaleX(1)}}{end}%,92%{{transform:scaleX(0)}}", seconds,
        f"transform:scaleX(0);{ORIGIN}right;{steps}",
    )
    p.rect(x, y - size * 1.2, length + 1, size * 1.7, "card", extra=hide)
    follow = p.animate(
        f"0%,{start}%,100%{{transform:translateX(0)}}"
        f"{end}%,92%{{transform:translateX({length:.1f}px)}}", seconds,
        f"transform:translateX({length:.1f}px);{steps}",
    )
    p.rect(x + 2, y - size, size * 0.55, size * 1.3, "cyan", 1, extra=follow)


def typing(theme, phone, label, note):
    p, room = strip(theme, phone, label, 50, 9)
    typed(p, 20, 30, 14, [(fit(note, room, 14), "ink")], 8, 38)
    return p.svg()


def terminal(theme, phone, label, note):
    p, room = strip(theme, phone, label, 92, 45)
    for i, color in enumerate(("coral", "mute", "blue")):
        p.dot(20 + i * 15, 16, 4, color)
    p.text(p.width - 18, 20, 12, "README.md", "mute", anchor="end", font=MONO)
    p.rect(1, 31, p.width - 2, 1, "line")
    typed(p, 20, 56, 14, [("$ ", "blue"), ("edit README.md", "ink")], 6, 30)
    answer = p.animate("0%,36%,94%,100%{opacity:0}39%,90%{opacity:1}", 9)
    p.add(f"<g {answer}>")
    p.path("M21 73l3.5 3.5l6.5 -7", "cyan", 1.8)
    p.text(37, 78, 13, fit(note, room - 17, 13), "mute", font=MONO)
    p.add("</g>")
    return p.svg()


def query(theme, phone, label, note):
    # on a phone the button goes below, or the query would not fit
    p, room = strip(theme, phone, label, 84 if phone else 50, 43 if phone else 9)
    size = 12 if phone else 14
    parts = [("UPDATE", "blue"), (" readme ", "ink"), ("SET", "blue"), (" text = ", "ink")]
    used = sum(len(content) for content, _ in parts) + 3
    note = fit(note, (p.width - 44 if phone else room) - used * size * LETTER, size)
    parts += [(f"'{note}'", "cyan"), (";", "mute")]
    typed(p, 20, 28 if phone else 30, size, parts, 6, 46)
    return p.svg()


def diff(theme, phone, label, note):
    p, room = strip(theme, phone, label, 66, 17)
    size = 12 if phone else 14
    p.text(20, 27, size, "- Only Matheus edits this page", "coral", font=MONO)
    typed(p, 20, 49, size, [(f"+ {fit(note, room - 2 * size * LETTER, size)}", "cyan")], 14, 42)
    return p.svg()


def words(theme, phone, label):
    p, _ = strip(theme, phone, label, 50, 9)
    size, x = 14, 20
    start = "Make this page "
    p.text(x, 30, size, start.rstrip(), "ink", font=MONO)
    x += len(start) * size * LETTER
    share = 100 / len(WORDS)  # each word has the same time
    path = []
    for i, word in enumerate(WORDS):
        begin, typed_at, erased_from = (share * (i + part) for part in (0.06, 0.3, 0.8))
        end = share * (i + 0.96)
        for j, letter in enumerate(word):
            on = begin + (typed_at - begin) * (j + 1) / len(word)
            off = end - (end - erased_from) * (j + 1) / len(word)
            show = p.animate(
                f"0%,{on - .01:.2f}%{{opacity:0}}{on:.2f}%,{off:.2f}%{{opacity:1}}"
                f"{off + .01:.2f}%,100%{{opacity:0}}", 12, f"opacity:{int(i == 0)}",
            )
            p.add(f"<g {show}>")
            p.text(x + j * size * LETTER, 30, size, letter, "blue", 600, font=MONO)
            p.add("</g>")
        far = f"translateX({len(word) * size * LETTER:.1f}px)"
        steps = f"{PACE}steps({len(word)})"
        path.append(
            f"{begin:.2f}%{{transform:translateX(0);{steps}}}{typed_at:.2f}%{{transform:{far}}}"
            f"{erased_from:.2f}%{{transform:{far};{steps}}}{end:.2f}%{{transform:translateX(0)}}"
        )
    rest = f"translateX({len(WORDS[0]) * size * LETTER:.1f}px)"
    follow = p.animate("".join(path), 12, f"transform:{rest}")
    p.rect(x + 2, 16, size * 0.55, size * 1.3, "cyan", 1, extra=follow)
    return p.svg()
