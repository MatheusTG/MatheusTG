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
}
STAGE_WIDTH, STAGE_HEIGHT = 186, 186


def draw(theme, phone, source, target):
    p = Picture(440 if phone else 880, 0, theme, "Toolkit as a query plan")
    right = p.width - 24
    chips_top = 490 if phone else 290
    web, y = place_chips(WEB, chips_top, right)
    base, bottom = place_chips(BASE, y, right)
    p.height = bottom + 26

    draw_window(p)
    query = [("EXPLAIN ", "blue"), (f"{source} ", "ink"), ("INTO ", "blue"), (f"{target};", "ink")]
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
    border = f'stroke="{p.colors["line"]}"'
    p.rect(0.5, 0.5, p.width - 1, p.height - 1, "card", 14, extra=border)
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
    border = f'stroke="{p.colors["line"]}"'
    p.rect(x, y, STAGE_WIDTH, STAGE_HEIGHT, "soft", 8, extra=border)
    p.rect(x, y, STAGE_WIDTH, 38, "blue", 8, 0.15)
    p.text(x + 16, y + 25, 17.5, name, "blue", 700)
    for i, tool in enumerate(tools):
        draw_icon(p, x + 16, y + 51 + i * 26, tool)
        p.text(x + 42, y + 64 + i * 26, 16.5, tool, weight=600)


def draw_icon(p, x, y, tool):
    p.add(f'<g transform="translate({x:g} {y:g}) scale(.625)">')
    if tool in LOGOS:
        p.add(f'<path d="{LOGOS[tool]}" fill="{p.colors["mute"]}"/>')
    else:
        p.path(OUTLINES[tool], "mute", 2)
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
