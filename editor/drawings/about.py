import base64
from pathlib import Path

from drawings.svg import Picture

FACTS = [
    ("16", "months full-stack", "at For Makers"),
    ("2", "research fellowships", "on data quality"),
    ("Open", "to work", "in data and software"),
]


def draw(theme, phone, intro, more):
    p = Picture(440 if phone else 880, 826 if phone else 330, theme, "About Matheus")
    if phone:
        draw_portrait(p, 440, 280)
        p.box(0, 292, 440, 312, 16)
        end = p.paragraph(26, 336, 20, intro, 36, weight=600, max_lines=5)
        p.paragraph(26, end + 12, 17.5, more, 40, "mute", max_lines=4)
        draw_facts_in_rows(p, 616)
    else:
        draw_portrait(p, 230, 330)
        p.box(242, 0, 638, 212, 16)
        end = p.paragraph(268, 44, 20, intro, 52, weight=600, max_lines=4)
        p.paragraph(268, end + 12, 17.5, more, 62, "mute", max_lines=2)
        draw_facts(p, 242, 224, 204.5)
    return p.svg()


def draw_portrait(p, width, height):
    photo = (Path(__file__).parent / f"portrait-{p.theme}.webp").read_bytes()
    p.define(
        '<linearGradient id="sky" x2="1" y2="1">'
        '<stop stop-color="#2a6fec"/><stop offset="1" stop-color="#2595ed"/></linearGradient>'
        f'<clipPath id="frame"><rect width="{width}" height="{height}" rx="16"/></clipPath>'
    )
    p.add(
        f'<g clip-path="url(#frame)"><rect width="{width}" height="{height}" fill="url(#sky)"/>'
        f'<image href="data:image/webp;base64,{base64.b64encode(photo).decode()}" '
        f'x="{width / 2 - 121:g}" y="26" width="242" height="331"/></g>'
    )


def draw_facts(p, x, y, width):
    for i, (value, *lines) in enumerate(FACTS):
        left = x + i * (width + 12)
        color, soft = draw_fact_box(p, i, left, y, width, 106)
        p.text(left + 20, y + 42, 32, value, color, 700)
        p.text(left + 20, y + 67, 14.5, lines[0], soft or "ink", 600)
        p.text(left + 20, y + 86, 14.5, lines[1], soft or "mute")


def draw_facts_in_rows(p, y):
    for i, (value, *lines) in enumerate(FACTS):
        top = y + i * 70
        color, soft = draw_fact_box(p, i, 0, top, 440, 58)
        p.text(26, top + 40, 32, value, color, 700)
        p.text(134, top + 25, 15, lines[0], soft or "ink", 600)
        p.text(134, top + 45, 15, lines[1], soft or "mute")


def draw_fact_box(p, i, x, y, width, height):
    """The last fact is an invitation, so it stands out. Returns the colors of its texts."""
    if i < len(FACTS) - 1:
        p.box(x, y, width, height, 16)
        return "blue", None
    p.rect(x, y, width, height, "blue", 16)
    return "on-blue", "on-blue"
