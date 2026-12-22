import math
import random

from drawings.svg import MONO, Picture

TOOLS = ["scikit-learn", "pandas", "NumPy", "LightGBM", "Matplotlib", "seaborn"]


def draw(theme, phone, research, learning):
    p = Picture(
        440 if phone else 880, 616 if phone else 270, theme,
        f"Researching now: {research}. Learning now: {learning}",
    )
    points = random.Random(11)
    if phone:
        draw_research(p, points, research, 440, 330, dx=-90, dy=60)
        p.add('<g transform="translate(0 346)">')
        draw_learning(p, points, learning, 440)
    else:
        draw_research(p, points, research, 540, 270)
        p.add('<g transform="translate(556 0)">')
        draw_learning(p, points, learning, 324)
    p.add("</g>")
    return p.svg()


def draw_research(p, points, title, width, height, dx=0, dy=0):
    """The rows gather around a peak, and one of them stays outside."""
    card = f'<rect width="{width}" height="{height}" rx="14"/>'
    p.define(f'<clipPath id="research">{card}</clipPath>')
    p.rect(0, 0, width, height, "card", 14)
    p.add(f'<g clip-path="url(#research)"><g transform="translate({dx} {dy})">')
    for i in range(6):
        size = math.sqrt(-2 * math.log(0.085 * (2 * i + 1)))
        p.add(
            f'<ellipse cx="455" cy="208" rx="{70 * size:.1f}" ry="{44 * size:.1f}" fill="none" '
            f'stroke="{p.colors["blue"]}" stroke-width="1.2" opacity="{0.15 + 0.08 * i:.2f}"/>'
        )
    for _ in range(60):
        p.dot(round(points.gauss(455, 40), 1), round(points.gauss(208, 24), 1), 2.3, "cyan", 0.75)
    p.pulse(330, 172, "coral")
    p.add("</g></g>")

    p.text(28, 42, 15, "Researching now", "cyan", 700)
    y = p.paragraph(28, 77, 25, title, 26 if width < 500 else 38, weight=700)
    p.text(28, y - 6, 15.5, "Discovering denial constraints", "mute")
    p.text(28, y + 15, 15.5, "and counting the rows that break them.", "mute")
    p.text(28, height - 94, 15, "¬( t.zip = s.zip ∧", font=MONO)
    p.colored_text(55, height - 71, 15, [("t.city ≠ s.city", "coral"), (" )", "ink")], font=MONO)
    p.text(28, height - 28, 15, "C++20 · DuckDB · Desbordante", "blue", 600)


def draw_learning(p, points, title, width):
    """A curve that separates two groups."""
    def boundary(x):
        return 214 + 20 * math.sin(x / 52) - x / 16

    p.define(f'<clipPath id="learning"><rect width="{width}" height="270" rx="14"/></clipPath>')
    p.rect(0, 0, width, 270, "card", 14)
    p.add('<g clip-path="url(#learning)">')
    curve = "M" + "L".join(f"{x} {boundary(x):.1f}" for x in range(0, width + 8, 8))
    p.path(f"{curve}V270H0Z", "none", 0, "blue", 0.16)
    p.path(curve, "blue", 2)
    for _ in range(46):
        x, y = points.uniform(8, width - 6), points.uniform(184, 264)
        if abs(y - boundary(x)) > 8:
            p.dot(round(x, 1), round(y, 1), 2.6, "blue" if y > boundary(x) else "coral", 0.85)
    p.add("</g>")

    p.text(26, 42, 15, "Learning now", "cyan", 700)
    p.text(26, 77, 25, title, weight=700)
    for i, tool in enumerate(TOOLS):
        p.text(26 + i % 2 * 150, 108 + i // 2 * 25, 16.5, tool, weight=600)
