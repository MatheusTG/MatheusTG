import json
from datetime import date
from pathlib import Path

from drawings.github import STATS, number
from drawings.svg import Picture

DATA = json.loads((Path(__file__).parent.parent / "repos.json").read_text())
REPOS = DATA["repos"]
TABLE = "inter,sans-serif"
LANGUAGES = {"TypeScript": "#4f8dff", "Python": "#22b8d6", "C": "#8496b3"}
STATUSES = {"Active": "cyan", "Live": "blue", "Source": "indigo", "Archived": "mute"}

COLUMNS = [
    (24, "start", "Repository"), (240, "start", "Status"), (324, "start", "Language"),
    (484, "end", "Commits"), (548, "end", "30 days"), (608, "end", "Lines"),
    (686, "end", "Started"), (728, "end", "PRs"), (774, "end", "Tests"),
    (856, "end", "Last commit"),
]


def draw(theme, phone):
    height = 126 + len(REPOS) * 46 if phone else 154 + len(REPOS) * 28
    p = Picture(440 if phone else 880, height, theme, "Repositories, most recent commits first")
    p.box(0.5, 0.5, p.width - 1, p.height - 1, 8)
    p.text(24, 33, 15, "Repositories", weight=600, font=TABLE)
    shown = f"Most recent commits first, {len(REPOS)} of {STATS['repositories']} shown"
    p.text(24, 52, 12.5, shown, "mute", 400, font=TABLE)
    updated = date.fromisoformat(DATA["date"])
    if phone:
        draw_list(p)
        note = f"Updated {updated:%-d %b %Y}"
        p.text(416, height - 16, 12.5, note, "mute", 400, "end", TABLE)
    else:
        p.dot(716, 29, 3, "cyan")
        p.text(856, 33, 12.5, f"Updated {updated:%-d %b %Y}", "mute", 400, "end", TABLE)
        draw_table(p)
    draw_lock(p, 24, height - 17)
    note = f"Private. {DATA['private_not_listed']} more are not listed."
    p.text(39, height - 16, 12.5, note, "mute", 400, font=TABLE)
    return p.svg()


def draw_table(p):
    for x, anchor, name in COLUMNS:
        p.text(x, 82, 12.5, name, "mute", 400, anchor, TABLE)
    p.path("M24 93H856", "line", 1)
    for i, repo in enumerate(REPOS):
        y = 116 + i * 28
        draw_name(p, 24, y, repo)
        draw_status(p, 240, y, repo["status"])
        draw_language(p, 324, y, repo["language"])
        values = [
            (number(repo["commits"]), "ink", 600),
            (str(repo["recent_commits"]), "ink" if repo["recent_commits"] else "mute", 400),
            (lines(repo["lines"]), "cyan", 400),
            (month(repo["started"]), "mute", 400),
            (str(repo["pull_requests"]), "mute", 400),
            (str(repo["tests"]), "mute", 400),
            (month(repo["last_commit"]), "mute", 400),
        ]
        for (x, anchor, _), (value, color, weight) in zip(COLUMNS[3:], values, strict=True):
            p.text(x, y, 13.5, value, color, weight, anchor, TABLE)
        p.path(f"M24 {y + 9.5}H856", "line", 1, opacity=0.6)


def draw_list(p):
    for i, repo in enumerate(REPOS):
        y = 90 + i * 46
        p.path(f"M24 {y - 20}H416", "line", 1, opacity=0.6)
        draw_name(p, 24, y, repo)
        draw_language(p, 24, y + 18, repo["language"])
        draw_status(p, 244, y + 9, repo["status"])
        commits = f"{number(repo['commits'])} commits"
        p.text(416, y, 13.5, commits, "ink", 600, "end", TABLE)
        p.text(416, y + 18, 13.5, month(repo["last_commit"]), "mute", 400, "end", TABLE)


def draw_name(p, x, y, repo):
    if repo["private"]:
        draw_lock(p, x, y - 1)
        p.text(x + 15, y, 13.5, repo["name"], "mute", 500, font=TABLE)
    else:
        p.text(x, y, 13.5, repo["name"], "ink", 600, font=TABLE)


def draw_status(p, x, y, status):
    color = STATUSES[status]
    border = f'stroke="{p.colors[color]}" stroke-opacity=".38" fill-opacity=".13"'
    p.rect(x, y - 14.5, 68, 20, color, 3, extra=border)
    p.text(x + 34, y - 0.5, 12.5, status, color, 500, "middle", TABLE)


def draw_language(p, x, y, language):
    p.add(f'<circle cx="{x + 4}" cy="{y - 4.5}" r="4" fill="{LANGUAGES[language]}"/>')
    p.text(x + 15, y, 13.5, language, "mute", 400, font=TABLE)


def draw_lock(p, x, y):
    p.rect(x, y - 7, 9.5, 7.5, "mute", 1.3)
    p.path(f"M{x + 2} {y - 7}v-2a2.7 2.7 0 0 1 5.4 0v2", "mute", 1.4)


def lines(count):
    if count < 1000:
        return f"+{count}"
    return f"+{count / 1000:.1f}k" if count < 99_500 else f"+{count / 1000:.0f}k"


def month(day):
    return f"{date.fromisoformat(day):%b %Y}"
