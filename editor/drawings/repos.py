import json
from dataclasses import dataclass
from datetime import date
from math import cos, pi, sin
from pathlib import Path
from textwrap import wrap

from drawings.github import STATS, number
from drawings.svg import Picture

DATA = json.loads((Path(__file__).parent.parent / "repos.json").read_text())
REPOS = DATA["repos"]
TABLE = "inter,sans-serif"
LANGUAGES = {"TypeScript": "#4f8dff", "Python": "#22b8d6", "C": "#8496b3"}
STATUSES = {"Active": "cyan", "Live": "blue", "Source": "indigo", "Archived": "mute"}

# the ones in the table until the owner chooses; one that is new in repos.json waits to be chosen
FIRST = (
    "english-lab", "undergraduate-research-next", "ic-features", "livestock", "json-parser",
    "fast-feet", "dogs-next", "agenda", "find-a-friend", "fintech", "PurpleTrip",
)


@dataclass(frozen=True)
class Column:
    name: str
    space: int  # before it, when all the columns are in the table
    width: int
    anchor: str = "end"


NAME = Column("Repository", 0, 208, "start")
COLUMNS = {
    "status": Column("Status", 8, 68, "start"),
    "language": Column("Language", 12, 88, "start"),
    "commits": Column("Commits", 10, 53),
    "recent_commits": Column("30 days", 10, 50),
    "lines": Column("Lines", 12, 48),
    "started": Column("Started", 10, 64),
    "pull_requests": Column("PRs", 11, 28),
    "tests": Column("Test files", 12, 58),
    "last_commit": Column("Last commit", 8, 74),
}

# the name of each order in the editor, and how the table says it
SORTS = {
    "last_commit": ("Last commit", "Most recent commits first"),
    "commits": ("Most commits", "Most commits first"),
    "lines": ("Most lines", "Most lines first"),
    "started": ("Newest", "Newest first"),
    "manual": ("By hand", ""),
}


def in_order(sort):
    return sorted(REPOS, key=lambda repo: repo[sort] or 0, reverse=True)


def chosen(shown, sort, status, descriptions, undescribed):
    """The repositories of the table. Names that are no longer in repos.json are left out."""
    if sort == "manual":
        repos = {repo["name"]: repo for repo in REPOS}
        listed = [repos[name] for name in shown if name in repos]
    else:
        listed = [repo for repo in in_order(sort) if repo["name"] in shown]
    return [
        repo | {
            "status": status.get(repo["name"], repo["status"]),
            # a hidden description stays written in the editor
            "about": "" if repo["name"] in undescribed else descriptions.get(repo["name"], ""),
        }
        for repo in listed
    ]


def first(repos, featured):
    """The featured ones go to the top, in the same order as the others."""
    return sorted(repos, key=lambda repo: repo["name"] not in featured)


def subtitle(repos, sort, featured):
    order = SORTS[sort][1]
    if order and any(repo["name"] in featured for repo in repos):
        order = f"Featured, then {order.lower()}"
    return ", ".join(filter(None, [order, f"{len(repos)} of {STATS['repositories']} shown"]))


def frame(theme, phone, height, title, repos, sort, featured):
    """What the table and the cards have around them."""
    name = ", ".join(filter(None, [title, SORTS[sort][1].lower()]))
    p = Picture(440 if phone else 880, height, theme, name)
    p.box(0.5, 0.5, p.width - 1, p.height - 1, 8)
    p.text(24, 33, 15, title, weight=600, font=TABLE)
    p.text(24, 52, 12.5, subtitle(repos, sort, featured), "mute", 400, font=TABLE)
    updated = f"Updated {date.fromisoformat(DATA['date']):%-d %b %Y}"
    if phone:
        p.text(416, height - 16, 12.5, updated, "mute", 400, "end", TABLE)
    else:
        p.dot(716, 29, 3, "cyan")
        p.text(856, 33, 12.5, updated, "mute", 400, "end", TABLE)
    draw_private_note(p, height - 16, repos)
    return p


def draw(theme, phone, title, shown, sort, columns, status, descriptions, undescribed, featured):
    repos = first(chosen(shown, sort, status, descriptions, undescribed), featured)
    texts = [wrap(repo["about"], 58 if phone else 100) for repo in repos]
    row = 46 if phone and {"language", "last_commit"} & set(columns) else 28  # one or two lines
    height = (126 if phone else 154) + sum(row + 17 * len(text) for text in texts)
    p = frame(theme, phone, height, title, repos, sort, featured)
    if phone:
        draw_list(p, repos, texts, columns, row, featured)
    else:
        draw_table(p, repos, texts, columns, featured)
    return p.svg()


def cards(theme, phone, title, shown, sort, columns, status, descriptions, undescribed, featured):
    repos = first(chosen(shown, sort, status, descriptions, undescribed), featured)
    large = [repo for repo in repos if repo["name"] in featured]
    small = repos[len(large):]
    side = 1 if phone else 2
    rows = [[repo] for repo in large] + [small[i:i + side] for i in range(0, len(small), side)]
    placed, y = [], 70
    for group in rows:
        is_large = group[0]["name"] in featured
        width = 392 if phone else 832 if is_large else 408
        texts = [wrap(repo["about"], (width - 36) // 7) for repo in group]
        height = 46 + 19 * max(map(len, texts)) + (4 if is_large else 0)
        if {"language", "commits", "last_commit"} & set(columns):
            height += 30 if any(texts) else 24
        for i, (repo, text) in enumerate(zip(group, texts, strict=True)):
            placed.append((24 + i * 424, y, width, height, repo, text, is_large))
        y += height + 12
    p = frame(theme, phone, y + 32, title, repos, sort, featured)
    for card in placed:
        draw_card(p, *card, columns)
    return p.svg()


def draw_card(p, x, y, width, height, repo, text, is_large, columns):
    p.box(x, y, width, height, 6, "soft")
    end = x + width - 18
    draw_name(p, x + 18, y + 29, repo, 16 if is_large else 14.5)
    if "status" in columns:
        draw_status(p, end - 68, y + 29, repo["status"])
    if is_large:
        draw_star(p, end - 84 if "status" in columns else end - 6, y + 24)
    for i, line in enumerate(text):
        p.text(x + 18, y + 52 + i * 19, 13.5, line, "ink", 400, font=TABLE)
    if "language" in columns:
        draw_language(p, x + 18, y + height - 17, repo["language"])
    facts = card_facts(repo, columns, is_large and width > 408)
    if facts:
        p.colored_text(end, y + height - 17, 13.5, facts, 500, "end", TABLE)


def card_facts(repo, columns, all_of_them):
    facts = []
    if "commits" in columns:
        facts.append((count(repo["commits"], "commit"), "ink"))
    if all_of_them:
        if "pull_requests" in columns and repo["pull_requests"]:
            facts.append((count(repo["pull_requests"], "PR"), "mute"))
        if "lines" in columns and repo["lines"]:
            facts.append((f"{lines(repo['lines'])} lines", "cyan"))
        if "tests" in columns and repo["tests"]:
            facts.append((count(repo["tests"], "test file"), "mute"))
    if "last_commit" in columns:
        facts.append((month(repo["last_commit"]), "mute"))
    dots = [(" · ", "mute")] * len(facts)
    return [part for pair in zip(facts, dots, strict=True) for part in pair][:-1]


def draw_private_note(p, y, repos):
    listed = sum(repo["private"] for repo in repos)
    missing = DATA["private_not_listed"] + sum(repo["private"] for repo in REPOS) - listed
    if listed:
        draw_lock(p, 24, y - 1)
        note = f"Private. {missing} more are not listed." if missing else "Private"
        p.text(39, y, 12.5, note, "mute", 400, font=TABLE)
    elif missing:
        p.text(24, y, 12.5, f"{missing} private ones are not listed.", "mute", 400, font=TABLE)


def places(columns):
    """Where each column goes. The space of the ones left out is shared by the others."""
    shown = {name: column for name, column in COLUMNS.items() if name in columns}
    used = NAME.width + sum(column.space + column.width for column in shown.values())
    extra = (832 - used) / len(shown) if shown else 0
    x = 24 + NAME.width
    for name, column in shown.items():
        x += column.space + extra
        yield name, column, x if column.anchor == "start" else x + column.width
        x += column.width


def draw_table(p, repos, texts, columns, featured):
    placed = list(places(columns))
    p.text(24, 82, 12.5, NAME.name, "mute", 400, font=TABLE)
    for _, column, x in placed:
        p.text(x, 82, 12.5, column.name, "mute", 400, column.anchor, TABLE)
    p.path("M24 93H856", "line", 1)
    y = 116
    for repo, text in zip(repos, texts, strict=True):
        end = y + 9.5 + 17 * len(text)
        if repo["name"] in featured:
            draw_highlight(p, y - 18, end)
        draw_name(p, 24, y, repo)
        draw_description(p, y + 17, repo, text)
        values = {
            "commits": (number(repo["commits"]), "ink", 600),
            "recent_commits": (
                str(repo["recent_commits"]), "ink" if repo["recent_commits"] else "mute", 400,
            ),
            "lines": (lines(repo["lines"]), "cyan" if repo["lines"] else "mute", 400),
            "started": (month(repo["started"]), "mute", 400),
            "pull_requests": (str(repo["pull_requests"]), "mute", 400),
            "tests": ("–" if repo["tests"] is None else str(repo["tests"]), "mute", 400),
            "last_commit": (month(repo["last_commit"]), "mute", 400),
        }
        for name, column, x in placed:
            if name == "status":
                draw_status(p, x, y, repo["status"])
            elif name == "language":
                draw_language(p, x, y, repo["language"])
            else:
                value, color, weight = values[name]
                p.text(x, y, 13.5, value, color, weight, column.anchor, TABLE)
        p.path(f"M24 {end}H856", "line", 1, opacity=0.6)
        y += 28 + 17 * len(text)


def draw_list(p, repos, texts, columns, row, featured):
    """On a phone there is only room for four of the columns."""
    y = 90
    for repo, text in zip(repos, texts, strict=True):
        second = y + 18 + 17 * len(text)
        if repo["name"] in featured:
            draw_highlight(p, y - 20, y - 20 + row + 17 * len(text))
        p.path(f"M24 {y - 20}H416", "line", 1, opacity=0.6)
        draw_name(p, 24, y, repo)
        draw_description(p, y + 17, repo, text)
        if "language" in columns:
            draw_language(p, 24, second, repo["language"])
        if "status" in columns:
            # between the two lines, unless the description is there
            middle = second if text and row > 28 else y + (row - 28) / 2
            draw_status(p, 244, middle, repo["status"])
        if "commits" in columns:
            commits = count(repo["commits"], "commit")
            p.text(416, y, 13.5, commits, "ink", 600, "end", TABLE)
        if "last_commit" in columns:
            p.text(416, second, 13.5, month(repo["last_commit"]), "mute", 400, "end", TABLE)
        y += row + 17 * len(text)


def draw_highlight(p, top, bottom):
    p.rect(1, top, p.width - 2, bottom - top, "blue", opacity=0.08)
    draw_star(p, 13, top + 13.5)


def draw_star(p, x, y):
    points = [
        (x + r * sin(i * pi / 5), y - r * cos(i * pi / 5))
        for i, r in enumerate([6, 2.6] * 5)
    ]
    p.path(f"M{'L'.join(f'{a:.1f} {b:.1f}' for a, b in points)}Z", "cyan", 1, "cyan")


def draw_description(p, y, repo, text):
    for i, line in enumerate(text):
        p.text(39 if repo["private"] else 24, y + i * 17, 12.5, line, "mute", 400, font=TABLE)


def draw_name(p, x, y, repo, size=13.5):
    if repo["private"]:
        draw_lock(p, x, y - 1)
        p.text(x + 15, y, size, repo["name"], "mute", 500, font=TABLE)
    else:
        p.text(x, y, size, repo["name"], "ink", 600, font=TABLE)


def draw_status(p, x, y, status):
    color = STATUSES[status]
    border = f'stroke="{p.colors[color]}" stroke-opacity=".38" fill-opacity=".13"'
    p.rect(x, y - 14.5, 68, 20, color, 3, extra=border)
    p.text(x + 34, y - 0.5, 12.5, status, color, 500, "middle", TABLE)


def draw_language(p, x, y, language):
    if language is None:  # GitHub found no code
        return
    color = LANGUAGES.get(language, p.colors["mute"])
    p.add(f'<circle cx="{x + 4:g}" cy="{y - 4.5:g}" r="4" fill="{color}"/>')
    p.text(x + 15, y, 13.5, language, "mute", 400, font=TABLE)


def draw_lock(p, x, y):
    p.rect(x, y - 7, 9.5, 7.5, "mute", 1.3)
    p.path(f"M{x + 2} {y - 7}v-2a2.7 2.7 0 0 1 5.4 0v2", "mute", 1.4)


def lines(added):
    if added is None:  # nobody counted them
        return "–"
    if added < 1000:
        return f"+{added}"
    return f"+{added / 1000:.1f}k" if added < 99_500 else f"+{added / 1000:.0f}k"


def count(total, name):
    return f"{number(total)} {name}{'' if total == 1 else 's'}"


def month(day):
    return f"{date.fromisoformat(day):%b %Y}"
