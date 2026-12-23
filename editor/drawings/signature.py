from drawings.svg import EMPTY, MONO, Picture

LINE = 22  # between two digits of the clock
DAY = 24 * 60 * 60


def draw(theme, phone, author, left):
    """Who edited last and the time left, in seconds, or nothing when no edit is on air."""
    if left is None or left < 1:
        return EMPTY
    who = author or "a visitor"
    p = Picture(440 if phone else 880, 34, theme, f"Last edited by {who}")
    p.pulse(10, 17, "cyan", 7)
    if left < DAY:
        end = clock(p, 24, 22, int(left))
    else:
        days = f"{left / DAY:.0f} day{'s' if left >= 1.5 * DAY else ''}"
        p.text(24, 22, 15, days, "ink", 600, font=MONO)
        end = 24 + len(days) * 9
    p.text(end + 7, 22, 15, f"left · last edited by {who}", "mute")
    return p.svg()


def clock(p, x, y, left):
    """Digits that count down to zero on their own. Returns where they end."""
    window = f'<rect x="{x}" y="{y - 16}" width="90" height="{LINE}"/>'
    p.define(f'<clipPath id="clock">{window}</clipPath>')
    p.add('<g clip-path="url(#clock)">')
    # how many seconds each digit lasts, and how many digits there are in its place
    places = [(600, 6), (60, 10), None, (10, 6), (1, 10)]
    if left >= 3600:
        places = [*([(36000, 3)] if left >= 36000 else []), (3600, 10), None, *places]
    for place in places:
        if place:
            digit(p, x, y, left, *place)
        else:
            p.text(x, y - 1, 15, ":", "ink", 600, font=MONO)
        x += 9
    p.add("</g>")
    return x


def digit(p, x, y, left, lasts, count):
    """A column with every digit, from the highest to zero, that goes up one step at a time."""
    turn = lasts * count
    passed = turn - 1 - left % turn
    now = passed // lasts
    roll = p.animate(
        f"from{{transform:translateY(0)}}to{{transform:translateY({-LINE * (count - 1)}px)}}", turn,
        f"transform:translateY({-LINE * now}px);animation-timing-function:steps({count},jump-none);"
        f"animation-delay:-{passed}s;animation-iteration-count:{left // turn + 1};"
        "animation-fill-mode:forwards",
    )
    p.add(f"<g {roll}>")
    for i in range(count):
        p.text(x, y + LINE * i, 15, str(count - 1 - i), "ink", 600, font=MONO)
    p.add("</g>")
