import base64
from pathlib import Path

from drawings.svg import Picture

FACTS = [
    ("2", "sides: research", "and product"),
    ("16", "months building", "web and mobile"),
    ("2022", "first research", "on data quality"),
]


def draw(theme, phone, intro, more):
    p = Picture(440 if phone else 880, 722 if phone else 330, theme, "About Matheus")
    if phone:
        draw_portrait(p, 440, 280)
        p.box(0, 292, 440, 312, 16)
        end = p.paragraph(26, 336, 20, intro, 36, weight=600, max_lines=5)
        p.paragraph(26, end + 12, 17.5, more, 40, "mute", max_lines=4)
        draw_facts(p, 0, 616, 138.5, padding=12)
    else:
        draw_portrait(p, 230, 330)
        p.box(242, 0, 638, 212, 16)
        end = p.paragraph(268, 44, 20, intro, 52, weight=600, max_lines=4)
        p.paragraph(268, end + 12, 17.5, more, 62, "mute", max_lines=2)
        draw_facts(p, 242, 224, 204.5, padding=20)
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


def draw_facts(p, x, y, width, padding):
    for i, (value, *lines) in enumerate(FACTS):
        left = x + i * (width + 12)
        p.box(left, y, width, 106, 16)
        p.text(left + padding, y + 42, 32, value, "blue", 700)
        p.text(left + padding, y + 67, 14.5, lines[0])
        p.text(left + padding, y + 86, 14.5, lines[1], "mute")
