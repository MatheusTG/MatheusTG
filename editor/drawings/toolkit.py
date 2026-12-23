import json
from pathlib import Path

from drawings.svg import MONO, Picture

STAGES = {
    "Store": ["PostgreSQL", "SQLAlchemy", "Prisma", "Knex"],
    "Process": ["C++", "C", "Python", "CMake"],
    "Analyze": ["SQL", "DuckDB", "Desbordante", "Jupyter", "Plotly"],
    "Deliver": ["TypeScript", "Node.js", "React", "Next.js"],
}
WEB = [
    "JavaScript", "Fastify", "NestJS", "Django", "Flask", "Docker", "React Native", "Redux",
    "Tailwind CSS", "Material UI", "Figma",
]
BASE = ["Linux", "Bash", "Git", "VS Code", "PyCharm", "Windows"]

# from Simple Icons, which are in the public domain (CC0)
LOGOS = json.loads((Path(__file__).parent / "icons.json").read_text())
OUTLINES = {
    "SQL": "M4 6c0-3 16-3 16 0v12c0 3-16 3-16 0zM4 6c0 3 16 3 16 0M4 12c0 3 16 3 16 0",
    "Desbordante": "M4 4h16v16H4zM4 10h16M10 4v16M14 15l2 2 3-4",
    "Windows": "M3 5h8v6H3zM13 4h8v7h-8zM3 13h8v6H3zM13 13h8v7h-8z",
    "VS Code": "M8 7L3 12l5 5M16 7l5 5-5 5M13.5 4l-3 16",
}
STAGE_WIDTH, STAGE_HEIGHT = 186, 186

DATA = ["DuckDB", "Desbordante", "PostgreSQL", "Jupyter", "Plotly"]
BACKEND = ["Node.js", "Fastify", "NestJS", "Django", "Flask", "Prisma", "Knex", "SQLAlchemy"]
FRONTEND = ["React", "Next.js", "React Native", "Redux", "Tailwind CSS", "Material UI", "Figma"]
TOOLS = ["Linux", "Windows", "Git", "Docker", "CMake", "VS Code", "PyCharm"]
AREAS = {
    "languages": ["C++", "C", "Python", "SQL", "TypeScript", "JavaScript", "Bash"],
    "data": DATA, "backend": BACKEND, "frontend": FRONTEND, "tools": TOOLS,
}
HIGHLIGHTS = {
    "C++": ("Fast algorithms", "for data profiling"),
    "Python": ("Data analysis", "and back ends"),
    "SQL": ("Questions to the data,", "DuckDB and PostgreSQL"),
    "TypeScript": ("Web and mobile", "products"),
}
OTHERS = {
    "Data": DATA, "Backend": BACKEND, "Frontend": FRONTEND,
    "Tools": ["C", "JavaScript", "Bash", *TOOLS],
}
MAIN_BLOCK = ["C++", "C", "Python", "SQL", *DATA]
BLOCKS = {
    "Interfaces": ["TypeScript", "JavaScript", *FRONTEND],
    "Servers": BACKEND,
    "Every day": ["Linux", "Windows", "Bash", "Git", "Docker", "CMake", "VS Code", "PyCharm"],
}
SECONDS_BY_AREA = 4


def draw(theme, phone, source, target):
    p = Picture(440 if phone else 880, 0, theme, "Toolkit as a query plan")
    right = p.width - 24
    chips_top = 490 if phone else 290
    web, y = place_chips(WEB, chips_top, right)
    base, bottom = place_chips(BASE, y, right)
    p.height = bottom + 26

    draw_window(p)
    query = [
        ("EXPLAIN SELECT ", "blue"), (f"{source} ", "ink"),
        ("INTO ", "blue"), (f"{target};", "ink"),
    ]
    p.colored_text(28, 64, 14.5, query, font=MONO)
    for i, (name, tools) in enumerate(STAGES.items()):
        x, y = (28 + i % 2 * 198, 86 + i // 2 * 198) if phone else (28 + i * 212.5, 86)
        if i > 0 and not phone:
            draw_step(p, x)
        draw_stage(p, x, y, name, tools)
    draw_chips(p, "Web", web)
    draw_chips(p, "Base", base)
    return p.svg()


def draw_window(p):
    p.box(0.5, 0.5, p.width - 1, p.height - 1, 14)
    p.path(f"M0 34H{p.width}", "line", 1)
    for i, color in enumerate(["coral", "mute", "blue"]):
        p.dot(20 + i * 16, 17, 4.5, color, 0.5 if color == "mute" else 0.9)
    p.text(p.width - 18, 22, 12.5, "query plan", "mute", anchor="end", font=MONO)


def draw_step(p, x):
    """A dot carries the data from the previous stage to this one."""
    p.path(f"M{x - 26.5:g} 108H{x:g}", "line", 2)
    move = p.animate(
        "from{transform:translateX(0);opacity:1}to{transform:translateX(24px);opacity:.2}", 1.6
    )
    p.add(f'<circle cx="{x - 25:g}" cy="108" r="3.5" fill="{p.colors["cyan"]}" {move}/>')


def draw_stage(p, x, y, name, tools):
    p.box(x, y, STAGE_WIDTH, STAGE_HEIGHT, 8, "soft")
    p.rect(x, y, STAGE_WIDTH, 38, "blue", 8, 0.15)
    p.text(x + 16, y + 25, 17.5, name, "blue", 700)
    for i, tool in enumerate(tools):
        draw_icon(p, x + 16, y + 51 + i * 26, tool)
        p.text(x + 42, y + 64 + i * 26, 16.5, tool, weight=600)


def draw_icon(p, x, y, tool, color="mute", size=15):
    p.add(f'<g transform="translate({x:g} {y:g}) scale({size / 24:g})">')
    if tool in LOGOS:
        p.add(f'<path d="{LOGOS[tool]}" fill="{p.colors[color]}"/>')
    else:
        p.path(OUTLINES[tool], color, 2)
    p.add("</g>")


def place_chips(names, y, right):
    """Breaks the row where it gets too wide, and returns where the next row goes."""
    chips, x = [], 92
    for name in names:
        width = 24 + len(name) * 8.3
        if x + width > right:
            x, y = 92, y + 32
        chips.append((name, x, y, width))
        x += width + 7
    return chips, y + 38


def draw_chips(p, title, chips):
    p.text(28, chips[0][2] + 18, 15, title, "mute", 700)
    for name, x, y, width in chips:
        p.add(
            f'<rect x="{x:g}" y="{y:g}" width="{width:g}" height="26" rx="13" fill="none" '
            f'stroke="{p.colors["line"]}" stroke-width="1.3"/>'
        )
        p.text(x + width / 2, y + 18, 14, name, anchor="middle")


def highlights(theme, phone):
    """The four main languages and what they are for, with everything else in smaller letters."""
    p = Picture(440 if phone else 880, 0, theme, title())
    for i, (name, uses) in enumerate(HIGHLIGHTS.items()):
        x, y = (i % 2 * 226, i // 2 * 170) if phone else (i * 223, 0)
        p.rect(x, y, 214 if phone else 211, 158, "card", 14)
        draw_icon(p, x + 22, y + 24, name, "blue", 30)
        p.text(x + 22, y + 88, 21, name, weight=700)
        for j, use in enumerate(uses):
            p.text(x + 22, y + 113 + j * 20, 14.5, use, "mute")
    top = 340 if phone else 170
    rows = {name: dotted(tools, 52 if phone else 90) for name, tools in OTHERS.items()}
    if phone:
        p.height = top + 14 + sum(42 + 21 * len(lines) for lines in rows.values())
    else:
        p.height = top + 160
    p.rect(0, top, p.width, p.height - top, "card", 14)
    y = top + 32
    for name, lines in rows.items():
        p.text(24, y, 14.5, name, "blue", 700)
        for i, line in enumerate(lines):
            p.text(*((24, y + 23 + i * 21) if phone else (112, y)), 14.5, line)
        y += 42 + 21 * len(lines) if phone else 34
    return p.svg()


def blocks(theme, phone):
    p = Picture(440 if phone else 880, 625 if phone else 336, theme, title())
    p.rect(0, 0, 440 if phone else 262, 196 if phone else 336, "blue", 14)
    p.text(24, 37, 19, "Data and performance", "on-blue", 700)
    for i, tool in enumerate(MAIN_BLOCK):
        x, y = (24 + i // 5 * 200, 72 + i % 5 * 27) if phone else (24, 76 + i * 29)
        draw_icon(p, x, y - 14, tool, "on-blue", 17)
        p.text(x + 25, y, 16, tool, "on-blue", 600)
    columns = 3 if phone else 5
    x, y = (0, 208) if phone else (274, 0)
    for name, tools in BLOCKS.items():
        lines = -(-len(tools) // columns)
        height = 50 + 27 * lines
        p.rect(x, y, p.width - x, height, "card", 14)
        p.text(x + 20, y + 31, 16.5, name, "blue", 700)
        for i, tool in enumerate(tools):
            left = x + 20 + i % columns * (134 if phone else 116)
            row = y + 60 + i // columns * 27
            draw_icon(p, left, row - 12.5, tool)
            p.text(left + 20, row, 14, tool, weight=600)
        y += height + 12
    return p.svg()


def filtered(theme, phone):
    """A query that asks for one area at a time, and the row with the answer lights up."""
    p = Picture(440 if phone else 880, 0, theme, title())
    rows = {area: dotted(tools, 52 if phone else 90) for area, tools in AREAS.items()}
    tops, y = [], 126 if phone else 122
    for lines in rows.values():
        tops.append(y)
        y += 41 + 21 * len(lines) if phone else 43
    p.height = y - 8 if phone else 330
    p.rect(0, 0, p.width, p.height, "card", 14)

    select = [("SELECT ", "blue"), ("tool ", "ink"), ("FROM ", "blue"), ("matheus ", "ink")]
    where = [("WHERE ", "blue"), ("area = ", "ink")]
    if phone:
        p.colored_text(24, 46, 16, select, font=MONO)
        p.colored_text(24, 70, 16, where, font=MONO)
        value_x, value_y = 24 + 13 * 9.6, 70
    else:
        p.colored_text(30, 48, 16, select + where, font=MONO)
        value_x, value_y = 30 + 38 * 9.6, 48
        p.text(30, 90, 13.5, "area", "mute")
        p.text(168, 90, 13.5, "tool", "mute")
    p.path(f"M{24 if phone else 30} {90 if phone else 100}H{p.width - 30}", "line", 1)
    for i, (area, lines) in enumerate(rows.items()):
        # without motion, only the first one shows
        p.add(f'<g opacity="{0 if i else 1}" {turn(p, i, len(rows))}>')
        height = 33 + 21 * len(lines) if phone else 34
        side = 12 if phone else 16
        p.rect(side, tops[i] - 21, p.width - 2 * side, height, "blue", 8, 0.15)
        p.colored_text(value_x, value_y, 16, [(f"'{area}'", "cyan"), (";", "ink")], font=MONO)
        p.add("</g>")
    for y, (area, lines) in zip(tops, rows.items(), strict=True):
        p.text(24 if phone else 30, y + 1, 15, area, "blue", 600, font=MONO)
        for i, line in enumerate(lines):
            p.text(*((24, y + 24 + i * 21) if phone else (168, y + 1)), 14.5 if phone else 15, line)
    return p.svg()


def turn(p, i, total):
    """The class that shows a part only in its turn, with a short fade on both sides."""
    size, fade = 100 / total, 100 * 0.4 / (SECONDS_BY_AREA * total)
    start, end = i * size, (i + 1) * size
    if i == 0:
        frames = (
            f"0%,{end - fade:g}%{{opacity:1}}{end:g}%,{100 - fade:g}%{{opacity:0}}"
            "100%{opacity:1}"
        )
    else:
        after = f"{end:g}%,100%{{opacity:0}}" if end < 100 else "100%{opacity:0}"
        frames = (
            f"0%,{start - fade:g}%{{opacity:0}}{start:g}%,{end - fade:g}%{{opacity:1}}{after}"
        )
    return p.animate(frames, SECONDS_BY_AREA * total)


def dotted(names, letters):
    """The names with dots between them, in lines of that many letters at most."""
    lines = [names[0]]
    for name in names[1:]:
        longer = f"{lines[-1]} · {name}"
        if len(longer) > letters:
            lines.append(name)
        else:
            lines[-1] = longer
    return lines


def title():
    return "Toolkit: " + ", ".join(tool for tools in AREAS.values() for tool in tools)
