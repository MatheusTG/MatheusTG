"""More designs for the GitHub numbers. The first one is in stats.py."""

import math

from drawings.github import CONTRIBUTIONS, STATS, number
from drawings.stats import TOTALS, WEEKS, WEEKS_IN_YEAR, YEARS
from drawings.svg import MONO, Picture

THIS_YEAR = YEARS[-1]
RECENT = YEARS[-5:]  # the lists have room for five years
BY_YEAR = {year: sum(weeks) for year, weeks in STATS["weeks"].items()}
WEEKS_SO_FAR = WEEKS[:len(TOTALS)]
BUSIEST = max(WEEKS)
# each count comes as [this year, total]
COUNTS = [
    (number(STATS["commits"][1]), "commits"),
    (number(STATS["pull_requests"][1]), "pull requests"),
    (number(STATS["repositories"]), "repositories"),
    (number(STATS["longest_streak"][1]), "days in a row"),
]
TITLE = f"{number(CONTRIBUTIONS)} contributions since {YEARS[0]}"


def share(contributions):
    """From 0 to 1. The square root lets a quiet week show next to a very busy one."""
    return math.sqrt(contributions / BUSIEST)


def notebook(theme, phone):
    p = Picture(440 if phone else 880, 418 if phone else 330, theme, TITLE)
    p.rect(0, 0, p.width, p.height, "card", 14)
    left, right = (56, 416) if phone else (92, 856)
    code = [
        ("contributions", "ink"), (".", "mute"), ("plot", "blue"), (".", "mute"), ("area", "blue"),
        ("(title=", "ink"), (f'"{number(CONTRIBUTIONS)} since {YEARS[0]}"', "cyan"), (")", "ink"),
    ]
    if phone:
        p.text(24, 32, 13, "In [6]:", "blue", font=MONO)
        p.box(20, 42, 400, 34, 6, "soft")
        p.colored_text(32, 64, 12.5, code, font=MONO)
        p.text(24, 104, 13, "Out[6]:", "coral", font=MONO)
    else:
        p.text(20, 42, 13, "In [6]:", "blue", font=MONO)
        p.box(left, 20, 768, 34, 6, "soft")
        p.colored_text(106, 42, 14, code, font=MONO)
        p.text(20, 96, 13, "Out[6]:", "coral", font=MONO)
    for i, (value, name) in enumerate(COUNTS):
        x, y = (24 + i % 2 * 200, 136 + i // 2 * 52) if phone else (92 + i * 150, 98)
        p.text(x, y, 22, value, weight=700)
        p.text(x, y + 18, 13.5, name, "mute")
    draw_area(p, left, right, *((236, 376) if phone else (132, 286)))
    return p.svg()


def draw_area(p, left, right, top, bottom):
    step = (right - left) / (len(WEEKS) - 1)
    for mark in (50, 150, 300):
        if mark <= BUSIEST:
            y = bottom - (bottom - top) * share(mark)
            p.path(f"M{left} {y:.0f}H{right}", "line", 1, extra='stroke-dasharray="2 5"')
            p.text(left - 8, y + 4, 12, str(mark), "mute", anchor="end", font=MONO)
    points = "L".join(
        f"{left + i * step:.1f} {bottom - (bottom - top) * share(week):.1f}"
        for i, week in enumerate(WEEKS_SO_FAR)
    )
    fill = p.gradient(("blue", 0.75), ("blue", 0.04), down=True)
    end = left + (len(WEEKS_SO_FAR) - 1) * step
    p.path(f"M{left} {bottom}L{points}L{end:.1f} {bottom}Z", "none", 0, fill)
    once = p.animate(
        "from{stroke-dashoffset:1}to{stroke-dashoffset:0}", 3.5,
        "stroke-dasharray:1;animation-iteration-count:1;animation-timing-function:ease-out",
    )
    p.path(f"M{points}", "cyan", 1.8, extra=f'pathLength="1" {once}')
    for i, year in enumerate(YEARS):
        x = round(left + i * WEEKS_IN_YEAR * step)
        p.path(f"M{x} {bottom}v6", "mute", 1.2)
        label = [(year, "ink")]
        if p.width > 440:
            label.append((f"  {number(BY_YEAR[year])}", "mute"))
        p.colored_text(x + 4, bottom + 22, 14, label, font=MONO)


def console(theme, phone):
    p = Picture(440 if phone else 880, 0, theme, TITLE)
    row, top = (56, 176) if phone else (32, 142)
    last = top + row * (len(RECENT) - 1)
    p.height = last + (116 if phone else 60)
    draw_window(p, "github.contributions")
    query = [
        [("SELECT ", "blue"), ("year, ", "ink"), ("sum", "blue"), ("(n), ", "ink")],
        [
            ("sum", "blue"), ("(", "ink"), ("sum", "blue"), ("(n)) ", "ink"), ("OVER ", "blue"),
            ("(", "ink"), ("ORDER BY ", "blue"), ("year) ", "ink"),
        ],
        [("FROM ", "blue"), ("contributions ", "ink"), ("GROUP BY ", "blue"), ("year;", "ink")],
    ]
    for i, line in enumerate(query if phone else [sum(query, [])]):
        p.colored_text(28, 64 + i * 22, 14.5, line, font=MONO)

    head, right = top - 42, p.width - 28
    p.text(28, head, 13, "year", "blue", font=MONO)
    p.text(170, head, 13, "sum", "blue", anchor="end", font=MONO)
    p.text(258, head, 13, "running", "blue", anchor="end", font=MONO)
    p.text(*((right, head) if phone else (290, head)), 13, "by week", "blue",
           anchor="end" if phone else "start", font=MONO)
    p.path(f"M28 {head + 10}H{right}", "line", 1.3)
    running = CONTRIBUTIONS - sum(BY_YEAR[year] for year in RECENT)
    left, bars = (28, 24) if phone else (290, 0)  # on the phone, the bars go below the numbers
    step = (right - left + 2) / WEEKS_IN_YEAR
    for i, year in enumerate(RECENT):
        y = top + i * row
        running += BY_YEAR[year]
        color = "cyan" if year == THIS_YEAR else "blue"
        strong = "cyan" if year == THIS_YEAR else "ink"
        p.text(28, y, 16, year, font=MONO)
        p.text(170, y, 16, number(BY_YEAR[year]), strong, 600, "end", MONO)
        p.text(258, y, 16, number(running), "mute", anchor="end", font=MONO)
        for j, week in enumerate(STATS["weeks"][year]):
            height = max(1.5, (20 if phone else 24) * share(week))
            p.rect(
                round(left + j * step, 1), round(y + bars + 5 - height, 1), round(step - 2.2, 1),
                round(height, 1), color if week else "line", 1.5,
            )
        p.path(f"M28 {y + bars + 11}H{right}", "line", 1, opacity=0.6)
    for i, (value, name) in enumerate(COUNTS):
        x, y = (28 + i % 2 * 200, last + 66 + i // 2 * 26) if phone else (28 + i * 208, last + 38)
        label = [(name.replace(" ", "_") + " ", "mute"), (value, "ink")]
        p.colored_text(x, y, 14, label, font=MONO)
    return p.svg()


def draw_window(p, name):
    p.box(0.5, 0.5, p.width - 1, p.height - 1, 14)
    p.path(f"M0 34H{p.width}", "line", 1)
    for i, color in enumerate(["coral", "mute", "blue"]):
        p.dot(20 + i * 16, 17, 4.5, color, 0.5 if color == "mute" else 0.9)
    p.text(p.width - 18, 22, 12.5, name, "mute", anchor="end", font=MONO)


def spiral(theme, phone):
    p = Picture(440 if phone else 880, 740 if phone else 400, theme, TITLE)
    p.rect(0, 0, p.width, p.height, "card", 14)
    p.add(f'<g transform="translate({"220 194) scale(.92" if phone else "236 200"})">')
    draw_turns(p)
    p.add("</g>")
    left, top = (28, 366) if phone else (490, 0)
    right = p.width - 36
    p.text(left, top + 62, 25, f"Every week since {YEARS[0]}", weight=700)
    p.text(left, top + 88, 15.5, "One turn is one year. The longer the ray,", "mute")
    p.text(left, top + 108, 15.5, "the busier the week.", "mute")
    best = max(BY_YEAR.values())
    for i, year in enumerate(RECENT):
        y = top + 144 + i * 25
        width = 210 * math.sqrt(BY_YEAR[year] / best)
        p.text(left, y, 15, year, "mute", font=MONO)
        p.rect(left + 50, y - 11, width, 12, "cyan" if year == THIS_YEAR else "blue", 6)
        p.text(left + 60 + width, y, 15, number(BY_YEAR[year]), weight=600)
    p.path(f"M{left} {top + 278}H{right}", "line", 1)
    for i, (value, name) in enumerate(COUNTS):
        x, y = left + i % 2 * 180, top + 316 + i // 2 * 40
        p.text(x, y, 24, value, weight=700)
        p.text(x + 14 + len(value) * 13.5, y, 14.5, name, "mute")
    return p.svg()


def draw_turns(p):
    """Around the point (0, 0). Every year takes the same share of the way from the center."""
    base = []
    for i, week in enumerate(WEEKS_SO_FAR):
        angle = math.radians(i % WEEKS_IN_YEAR / WEEKS_IN_YEAR * 360 - 90)
        x, y = math.cos(angle), math.sin(angle)
        start = 60 + 98 * i / len(WEEKS)
        base.append(f"{start * x:.1f} {start * y:.1f}")
        if week:
            end = start + 3 + 29 * share(week)
            recent = i // WEEKS_IN_YEAR == len(YEARS) - 1
            color = "coral" if week == BUSIEST else "cyan" if recent else "blue"
            p.path(
                f"M{base[-1]}L{end * x:.1f} {end * y:.1f}", color, 4,
                opacity=1 if recent else round(0.5 + 0.5 * min(1, math.sqrt(week / 90)), 2),
            )
    p.path("M" + "L".join(base), "line", 1.2)
    p.text(0, 4, 34, number(CONTRIBUTIONS), weight=700, anchor="middle")
    p.text(0, 24, 13.5, "contributions", "mute", anchor="middle")
    p.text(8, -180, 14, "Jan", "mute")
    p.text(192, 5, 14, "Apr", "mute")
    p.text(0, 194, 14, "Jul", "mute", anchor="middle")
    p.text(-192, 5, 14, "Oct", "mute", anchor="end")


def panel(theme, phone):
    p = Picture(440 if phone else 880, 660 if phone else 342, theme, TITLE)
    # a year of weeks and not the calendar year, which is empty in January
    year = WEEKS_SO_FAR[-WEEKS_IN_YEAR:]
    width, height = (440, 190) if phone else (300, 220)
    p.rect(0, 0, width, height, "blue", 16)
    p.text(26, 42, 16, f"Contributions since {YEARS[0]}", "on-blue")
    p.text(26, 112, 70, number(CONTRIBUTIONS), "on-blue", 700)
    p.text(26, 144, 16, f"{number(sum(year))} in the last 52 weeks", "on-blue", 600)
    bar = width - 52
    p.rect(26, height - 30, bar, 10, "on-blue", 5, 0.25)
    p.rect(26, height - 30, bar * sum(year) / CONTRIBUTIONS, 10, "on-blue", 5)

    p.add('<g transform="translate(0 202)">' if phone else '<g transform="translate(312 0)">')
    draw_year(p, year, 440 if phone else 568)
    p.add("</g>")
    for i, (value, name) in enumerate(COUNTS):
        x, y = (i % 2 * 226, 434 + i // 2 * 117) if phone else (i * 223, 232)
        side = 214 if phone else 211
        p.box(x + 0.5, y + 0.5, side - 1, 108, 16)
        p.text(x + 22, y + 54, 36, value, weight=700)
        p.text(x + 22, y + 84, 15.5, name, "mute")
        if name == "days in a row":
            draw_ring(p, x + side - 40, y + 42, STATS["longest_streak"][1])
    return p.svg()


def draw_year(p, weeks, width):
    p.box(0.5, 0.5, width - 1, 219, 16)
    p.text(22, 34, 16, "The last 52 weeks", weight=700)
    best = max(weeks)
    busiest = weeks.index(best)
    step = (width - 42) / len(weeks)
    grow = p.animate(
        "from{transform:scaleY(0)}to{transform:scaleY(1)}", 0.6,
        "animation-iteration-count:1;animation-fill-mode:both;animation-timing-function:ease-out;"
        "transform-box:fill-box;transform-origin:bottom",
    )
    for i, week in enumerate(weeks):
        height = max(3, 118 * week / (best or 1))
        color = "coral" if i == busiest else "blue" if week else "line"
        p.rect(
            round(22 + i * step, 1), round(194 - height, 1), round(step * 0.71, 1),
            round(height, 1), color, 2.5,
            extra=f'{grow} style="animation-delay:{i * 0.02:.2f}s"',
        )
    late = busiest > len(weeks) / 2
    p.text(
        22 + busiest * step + (step * 0.71 if late else 0), 66, 14.5, f"{best} in one week",
        "coral", 600, "end" if late else "start",
    )
    p.text(22, 212, 13, "a year ago", "mute")
    p.text(width - 22, 212, 13, "now", "mute", anchor="end")


def draw_ring(p, x, y, days):
    circle = f"M{x:g} {y - 24:g}a24 24 0 1 1 -.01 0"
    p.path(circle, "line", 7)
    p.path(circle, "cyan", 7, extra=f'pathLength="365" stroke-dasharray="{min(days, 365)} 365"')
    p.text(x, y + 5, 12.5, "/365", "mute", anchor="middle")


def describe(theme, phone):
    p = Picture(440 if phone else 880, 528 if phone else 264, theme, TITLE)
    p.rect(0, 0, p.width, p.height, "card", 14)
    draw_table(p, phone)
    if phone:
        p.path("M28 262H412", "line", 1)
        draw_years(p, 28, 262, 384, 17)
    else:
        p.path("M398 28V236", "line", 1)
        draw_years(p, 424, 0, 428, 15)
    return p.svg()


def draw_table(p, phone):
    size = 17 if phone else 15
    total_x = 412 if phone else 372
    year_x = total_x - (92 if phone else 84)
    p.text(28, 40, size, "github.describe()", weight=600, font=MONO)
    p.text(year_x, 72, size - 1, THIS_YEAR, "blue", 600, "end", MONO)
    p.text(total_x, 72, size - 1, "total", "blue", 600, "end", MONO)
    active = {year: sum(week > 0 for week in weeks) for year, weeks in STATS["weeks"].items()}
    rows = [
        ("contributions", number(BY_YEAR[THIS_YEAR]), number(CONTRIBUTIONS)),
        ("commits", *map(number, STATS["commits"])),
        ("pull_requests", *map(number, STATS["pull_requests"])),
        ("active_weeks", number(active[THIS_YEAR]), number(sum(active.values()))),
        ("longest_streak", *(f"{days} d" for days in STATS["longest_streak"])),
        ("repositories", "", number(STATS["repositories"])),
    ]
    for i, (name, year, total) in enumerate(rows):
        y = 100 + i * 28
        p.path(f"M28 {y - 19}H{total_x}", "line", 1)
        p.text(28, y, size, name, "mute", font=MONO)
        p.text(year_x, y, size, year, weight=600, anchor="end", font=MONO)
        p.text(total_x, y, size, total, weight=600, anchor="end", font=MONO)


def draw_years(p, x, y, width, size):
    p.text(x, y + 40, size, "Contributions per week", weight=700)
    p.text(x + width, y + 40, size - 1, "Jan to Dec", "mute", anchor="end")
    left = x + 54
    step = (x + width - left) / (WEEKS_IN_YEAR - 1)
    for i, year in enumerate(RECENT):
        base = y + 116 + i * 30
        points = "L".join(
            f"{left + j * step:.1f} {base - 62 * share(week):.1f}"
            for j, week in enumerate(STATS["weeks"][year])
        )
        color = "cyan" if year == THIS_YEAR else "blue"
        p.path(f"M{left} {base}L{points}L{x + width} {base}Z", color, 1.7, "card")
        p.text(x, base, size - 1, year, "mute", font=MONO)
