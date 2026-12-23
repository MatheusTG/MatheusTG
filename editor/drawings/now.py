import math
from functools import cache

from drawings.story import ease, needed
from drawings.svg import MONO, Picture

TOOLS = ["scikit-learn", "pandas", "NumPy", "LightGBM", "Matplotlib", "seaborn"]
ROWS = [("87300", "Maringá"), ("87300", "Campo Mourão")]
LOOP = 20  # seconds
TIMES = [i / 5 for i in range(LOOP * 5 + 1)]
STEPS = 700  # with more training, the curve goes up to the names of the tools
WIDTH = 324  # the points and the curve are placed in a card this wide, and stretched to fit others
ABOVE = [
    (24, 198), (46, 207), (80, 198), (100, 212), (123, 194),
    (153, 189),
]
BELOW = [
    (21, 246), (100, 250), (176, 224), (198, 237), (218, 254),
    (239, 194), (247, 252), (254, 218), (276, 204), (290, 230),
]


def draw(theme, phone, research, learning):
    p = Picture(
        440 if phone else 880, 616 if phone else 270, theme,
        f"Researching now: {research}. Learning now: {learning}",
    )
    if phone:
        draw_research(p, research, 440, 330)
        p.add('<g transform="translate(0 346)">')
        draw_learning(p, learning, 440)
    else:
        draw_research(p, research, 540, 270)
        p.add('<g transform="translate(556 0)">')
        draw_learning(p, learning, 324)
    p.add("</g>")
    return p.svg()


def draw_research(p, title, width, height):
    """Two rows with the same zip code and different cities break the rule, one part at a time."""
    p.rect(0, 0, width, height, "card", 14)
    p.text(28, 42, 15, "Researching now", "cyan", 700)
    y = p.paragraph(28, 77, 25, title, 26 if width < 500 else 38, weight=700)
    p.text(28, y - 6, 15.5, "Discovering denial constraints", "mute")
    p.text(28, y + 15, 15.5, "and counting the rows that break them.", "mute")
    p.text(28, height - 28, 15, "C++20 · DuckDB · Desbordante", "blue", 600)

    y = height - (108 if width < 500 else 94)  # in the narrow card, the table is above the tools
    same_zip = change(p, "ink", "cyan", 1.8)
    other_city = change(p, "ink", "coral", 4.6)
    p.text(28, y, 15, "¬(", font=MONO)
    code(p, 55, y, "t.zip = s.zip", "cyan", same_zip)
    p.text(181, y, 15, "∧", font=MONO)
    code(p, 55, y + 23, "t.city ≠ s.city", "coral", other_city)
    p.text(199, y + 23, 15, ")", font=MONO)

    left = width - 206
    p.text(left, y - 16, 14, "zip", "mute")
    p.text(left + 70, y - 16, 14, "city", "mute")
    for i, (zip_code, city) in enumerate(ROWS):
        row = y + 15 + 30 * i
        p.path(f"M{left} {row - 20}h178", "line", 1)
        code(p, left, row, zip_code, "cyan", same_zip)
        code(p, left + 70, row, city, "coral", other_city)


def change(p, before, after, start):
    """The class that goes from one color to the other, stays there and returns before the loop."""
    a, b = (f"{{fill:{p.colors[color]}}}" for color in (before, after))
    first, last = 100 * start / LOOP, 100 * (start + 1) / LOOP
    return p.animate(f"0%,{first:g}%,95%,100%{a}{last:g}%,89%{b}", LOOP)


def code(p, x, y, content, color, animation):
    p.fonts.add("jetbrains-mono")
    p.add(
        f'<text x="{x:g}" y="{y:g}" font-family="{MONO}" font-size="15" font-weight="500" '
        f'fill="{p.colors[color]}" {animation}>{content}</text>'
    )


def draw_learning(p, title, width):
    """A curve learns to separate two groups, and the points on the wrong side are in coral."""
    stretch = width / WIDTH
    p.define(f'<clipPath id="learning"><rect width="{width}" height="270" rx="14"/></clipPath>')
    p.rect(0, 0, width, 270, "card", 14)
    p.add('<g clip-path="url(#learning)">')

    curves = [[height_at(weights, x) for x in range(0, WIDTH + 1, 12)] for weights in moments()]

    def area(heights):
        # the sides and the bottom are outside the card, so only the curve shows its stroke
        points = "L".join(f"{12 * i * stretch:.1f} {y:.1f}" for i, y in enumerate(heights))
        return f"M-9 {heights[0]:.1f}L{points}L{width + 9} {heights[-1]:.1f}V280H-9Z"

    kept = needed(TIMES, curves, 0.3)
    look = f'fill="{p.colors["blue"]}" fill-opacity=".16" stroke="{p.colors["blue"]}"'
    p.add(
        f'<path class="moving" {look} stroke-width="2" d="{area(curves[0])}">'
        f'<animate attributeName="d" dur="{LOOP}s" repeatCount="indefinite" '
        f'keyTimes="{";".join(f"{TIMES[i] / LOOP:g}" for i in kept)}" '
        f'values="{";".join(area(curves[i]) for i in kept)}"/></path>'
        f'<path class="still" {look} stroke-width="2" d="{area(learned_curve())}"/>'
    )
    for points, color, side in ((ABOVE, "cyan", 1), (BELOW, "blue", -1)):
        for x, y in points:
            wrong = [side * (height_at(weights, x) - y) < 0 for weights in moments()]
            p.add(
                f'<circle cx="{x * stretch:.1f}" cy="{y}" r="3" fill="{p.colors[color]}" '
                f"{color_by_side(p, wrong, color)}/>"
            )
    p.add("</g>")

    p.text(26, 42, 15, "Learning now", "cyan", 700)
    p.text(26, 77, 25, title, weight=700)
    for i, tool in enumerate(TOOLS):
        p.text(26 + i % 2 * 150, 108 + i // 2 * 25, 16.5, tool, weight=600)


def color_by_side(p, wrong, color):
    if not any(wrong):
        return ""
    fills = [f"{{fill:{p.colors['coral' if is_wrong else color]}}}" for is_wrong in wrong]
    frames = [f"0%{fills[0]}"]
    for i in range(1, len(wrong)):
        if wrong[i] != wrong[i - 1]:
            before, after = max(0, i - 1), min(len(wrong) - 1, i + 1)
            frames += [f"{before}%{fills[i - 1]}", f"{after}%{fills[i]}"]
    return p.animate("".join([*frames, f"100%{fills[-1]}"]), LOOP)


def features(x):
    return [((x - WIDTH / 2) / (WIDTH / 2)) ** power for power in range(4)]


def height_at(weights, x):
    return 222 + 40 * sum(w * f for w, f in zip(weights, features(x), strict=True))


@cache
def train():
    """A logistic regression that starts with the wrong slope. Returns the curve of every step."""
    points = [
        (features(x), (y - 222) / 40, side)
        for group, side in ((ABOVE, -1), (BELOW, 1)) for x, y in group
    ]
    weights, scale, curves = [0, 1, 0, 0], 1.6, []
    for _ in range(STEPS + 1):
        curves.append([w / scale for w in weights])
        slopes, scale_slope = [0] * 4, 0
        for inputs, y, side in points:
            guess = scale * y - sum(w * f for w, f in zip(weights, inputs, strict=True))
            push = side / (1 + math.exp(side * guess)) / len(points)
            scale_slope += push * y
            slopes = [s - push * f for s, f in zip(slopes, inputs, strict=True)]
        weights = [w + 0.5 * s for w, s in zip(weights, slopes, strict=True)]
        scale = max(0.4, scale + 0.5 * scale_slope)
    return curves


def learned_curve():
    return [height_at(train()[-1], x) for x in range(0, WIDTH + 1, 12)]


@cache
def moments():
    """The curve at each time. The first steps change it the most, so they take longer."""
    curves = []
    for time in TIMES:
        learned = max(0, min(1, (time - 7.5) / 7)) * (1 - ease(time, 17.8, 19.8))
        curves.append(train()[round((STEPS + 1) ** learned) - 1])
    return curves
