from datetime import date
from itertools import accumulate

from drawings.github import CONTRIBUTIONS, STATS, number
from drawings.svg import ITALIC, SERIF, Picture

WEEKS_IN_YEAR = 53
YEARS = sorted(STATS["weeks"])
WEEKS = [week for year in YEARS for week in STATS["weeks"][year]]
TODAY = date.fromisoformat(STATS["date"])
WEEKS_SO_FAR = (len(YEARS) - 1) * WEEKS_IN_YEAR + (TODAY.timetuple().tm_yday - 1) // 7 + 1
TOTALS = list(accumulate(WEEKS))[:WEEKS_SO_FAR]

MILESTONES = [
    ("internship starts", "March 2024", "2024", 9, 40),
    ("C++ research starts", "April 2026", "2026", 13, 62),
]


def draw(theme, phone):
    p = Picture(
        440 if phone else 880, 628 if phone else 360, theme,
        f"{number(CONTRIBUTIONS)} contributions since {YEARS[0]}",
    )
    p.rect(0, 0, p.width, p.height, "card", 14)
    if phone:
        draw_chart(p, 64, 412, caption_left=28)
        draw_numbers(p, 28, 412, 418)
    else:
        draw_chart(p, 64, 640, caption_left=64)
        draw_numbers(p, 678, 844, 92)
    return p.svg()


def draw_chart(p, left, right, caption_left):
    top, bottom = 48, 292
    ceiling = CONTRIBUTIONS * 1.045

    def x_of(week):
        return left + (right - left) * week / (len(WEEKS) - 1)

    def y_of(total):
        return bottom - (bottom - top) * total / ceiling

    for total in range(0, CONTRIBUTIONS + 1, 2000):
        p.path(f"M{left} {y_of(total):.0f}H{right}", "line" if total else "ink", 1.1)
        p.text(left - 8, y_of(total) + 5, 15, number(total), "mute", anchor="end", font=SERIF)
    for i, year in enumerate(YEARS):
        x = round(x_of(i * WEEKS_IN_YEAR))
        p.path(f"M{x} {bottom}v5", "ink", 1)
        p.text(x, bottom + 22, 16, year, "mute", font=SERIF)

    blue = p.colors["blue"]
    p.define(
        '<linearGradient id="area" x2="0" y2="1">'
        f'<stop stop-color="{blue}" stop-opacity=".38"/>'
        f'<stop offset="1" stop-color="{blue}" stop-opacity="0"/></linearGradient>'
    )
    line = "M" + "L".join(f"{x_of(i):.1f} {y_of(total):.1f}" for i, total in enumerate(TOTALS))
    p.path(f"{line}V{bottom}H{left}Z", "none", 0, "url(#area)")
    p.path(line, "blue", 2.6)
    p.dot(round(x_of(len(TOTALS) - 1), 1), round(y_of(TOTALS[-1]), 1), 5, "coral")

    for name, when, year, week, height in MILESTONES:
        week += YEARS.index(year) * WEEKS_IN_YEAR
        x, y = round(x_of(week)), round(y_of(TOTALS[week]))
        p.path(f"M{x} {y - 6}V{y - height}", "ink", 1)
        p.text(x + 4, y - height - 24, 16, name, anchor="end", font=ITALIC)
        p.text(x + 4, y - height - 7, 15, when, "mute", anchor="end", font=SERIF)

    caption = [("Fig. 3.  ", "ink"), ("Cumulative contributions, private work included.", "mute")]
    p.colored_text(caption_left, 340, 16, caption, font=ITALIC)


def draw_numbers(p, left, right, y):
    p.text(left - 2, y, 58, number(CONTRIBUTIONS), weight=600, font=SERIF)
    p.text(left, y + 24, 17, f"contributions since {YEARS[0]}", "mute", font=ITALIC)
    # each count comes as [this year, total]
    rows = {
        "commits": number(STATS["commits"][1]),
        "pull requests": number(STATS["pull_requests"][1]),
        "repositories": number(STATS["repositories"]),
        "best streak": f"{STATS['longest_streak'][1]} days",
    }
    for i, (name, value) in enumerate(rows.items()):
        row = y + 70 + i * 38
        p.path(f"M{left} {row - 25}H{right}", "line", 1)
        p.text(left, row, 18, name, "mute", font=SERIF)
        p.text(right, row, 19, value, weight=600, anchor="end", font=SERIF)
