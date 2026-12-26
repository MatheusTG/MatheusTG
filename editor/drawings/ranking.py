"""The first places of Data Keeper, the game of this profile."""

from drawings.github import number
from drawings.play import keeper, scene
from drawings.svg import Picture

GAME = "Data Keeper"
SHOWN = 5
MEDALS = ("cyan", "blue", "indigo")


def fit(name, letters):
    return name if len(name) <= letters else f"{name[:letters - 1]}…"


def describe(places):
    who = ", ".join(f"{row['place']}. {row['name']} {number(row['score'])}" for row in places)
    return f"Ranking of {GAME}: {who or 'nobody yet'}"


def play_button(p, x, y):
    p.rect(x, y, 104, 36, "blue", 10)
    p.text(x + 42, y + 24, 16, "Play", "on-blue", 700, "middle")
    p.path(f"M{x + 68} {y + 12}l9 6l-9 6Z", "on-blue", 1.5, "on-blue")


def table(theme, phone, title, invite, period, places):
    places = places[:SHOWN]
    p = Picture(440 if phone else 880, 464 if phone else 270, theme, describe(places))
    p.rect(0, 0, p.width, p.height, "card", 14)
    p.text(28, 42, 15, heading(period), "cyan", 700)
    p.paragraph(28, 78, 27, title, 24 if phone else 17, weight=700, max_lines=2)
    size = 2.9
    p.add(f'<g transform="translate({-13 * size + 32:g} {104 if phone else 144}) scale({size})">')
    scene(p)
    p.add("</g>")
    if phone:
        play_button(p, 308, 128)
        rows(p, 28, 238, 384, 16, invite, places)
    else:
        play_button(p, 224, 170)
        rows(p, 372, 48, 480, 24, invite, places)
    return p.svg()


def heading(period):
    return f"{GAME} · {'this week' if period == 'week' else 'all time'}"


def rows(p, x, y, width, letters, invite, places):
    """The bar behind each name compares its score with the first one."""
    best = places[0]["score"] if places else 1
    for i in range(SHOWN):
        middle = y + i * 45
        p.rect(x, middle - 18, width, 36, "soft", 8)
        color = MEDALS[i] if i < len(MEDALS) else "mute"
        if i < len(places):
            score = places[i]["score"]
            part = max(0.02, score / max(1, best))
            p.rect(x, middle - 18, width * part, 36, color, 8, opacity=0.16)
            p.text(x + 52, middle + 6, 17, fit(places[i]["name"], letters), weight=600)
            p.text(x + width - 14, middle + 6, 17, number(score), weight=700, anchor="end")
        elif i == len(places):
            p.text(x + 52, middle + 6, 16, invite, "mute")
        p.text(x + 24, middle + 6, 17, str(i + 1), color, 700, "middle")


def podium(theme, phone, title, invite, period, places):
    places = places[:SHOWN]
    p = Picture(440 if phone else 880, 396 if phone else 334, theme, describe(places))
    p.rect(0, 0, p.width, p.height, "card", 14)
    p.text(28, 42, 15, heading(period), "cyan", 700)
    p.text(28, 76, 25, title, weight=700)
    play_button(p, p.width - 132, 24)

    width = 124 if phone else 190
    middle, floor = p.width / 2, 336 if phone else 284
    for i, (side, height) in enumerate(((0, 126), (-1, 102), (1, 82))):
        x, top = middle + side * (width + 8) - width / 2, floor - height
        center = x + width / 2
        p.rect(x, top, width, height, MEDALS[i], 8, opacity=0.2)
        p.rect(x, top, width, 5, MEDALS[i], 2)
        p.text(center, top + 38, 28, str(i + 1), MEDALS[i], 700, "middle")
        if i < len(places):
            name = fit(places[i]["name"], 12 if phone else 20)
            p.text(center, top - 12, 16, name, weight=600, anchor="middle")
            p.text(center, floor - 10, 15, number(places[i]["score"]), weight=700, anchor="middle")
        elif i == len(places):
            p.text(center, top - 12, 11 if phone else 15, invite, "mute", anchor="middle")
    hop = p.animate(
        "0%,60%,80%,100%{transform:translateY(0)}70%,90%{transform:translateY(-6px)}",
        3, "animation-timing-function:ease-in-out",
    )
    p.add(f'<g transform="translate({middle - 18:g} {floor - 126 - 82}) scale(2)"><g {hop}>')
    keeper(p, 0)
    p.add("</g></g>")
    others = " · ".join(
        f"{row['place']}. {fit(row['name'], 12 if phone else 24)} {number(row['score'])}"
        for row in places[3:]
    )
    p.text(middle, p.height - 24, 13 if phone else 15, others, "mute", 600, "middle")
    return p.svg()
