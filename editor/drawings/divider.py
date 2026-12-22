from math import exp

from drawings.github import CONTRIBUTIONS, number
from drawings.svg import MONO, Picture

STEP = 13.7


def progress_bar(theme, phone, label):
    p = Picture(440 if phone else 880, 40, theme, "A progress bar filling up")
    total = number(CONTRIBUTIONS)
    p.text(4, 25, 13.5, label, "mute", font=MONO)
    p.text(p.width - 4, 25, 13.5, f"{total}/{total}", "mute", anchor="end", font=MONO)

    cells, odd_one = (15, 10) if phone else (46, 31)
    for i in range(cells):
        x = 122 + i * STEP
        start = i / cells * 60
        fill = p.animate(
            f"0%,{start:.1f}%{{opacity:0}}{start + 1.5:.1f}%,94%{{opacity:1}}100%{{opacity:0}}", 14
        )
        p.rect(x, 12, STEP - 3, 16, "line", 2)
        p.rect(x, 12, STEP - 3, 16, "coral" if i == odd_one else "blue", 2, extra=fill)
    return p.svg()


def thread(theme, phone):
    p = Picture(440 if phone else 880, 28, theme, "A thin line with three points")
    middle = p.width / 2
    length = middle - 60
    p.rect(40, 13.25, length, 1.5, p.gradient(("blue", 0), ("blue", 0.9)))
    p.rect(middle + 20, 13.25, length, 1.5, p.gradient(("blue", 0.9), ("blue", 0)))
    p.dot(middle - 10, 14, 2.5, "blue")
    p.dot(middle, 14, 4, "cyan")
    p.dot(middle + 10, 14, 2.5, "blue")
    return p.svg()


def distributions(theme, phone):
    p = Picture(440 if phone else 880, 56, theme, "Three overlapping distributions")
    scale = p.width / 880
    for center, spread, height, color in (
        (300, 74, 30, "blue"), (440, 56, 42, "cyan"), (585, 80, 27, "blue"),
    ):
        curve = "L".join(
            f"{x * scale:.1f} {50 - height * exp(-(((x - center) / spread) ** 2) / 2):.1f}"
            for x in range(20, 861, 10)
        )
        fill = p.gradient((color, 0.34), (color, 0.03), down=True)
        p.path(f"M{curve}L{860 * scale:g} 50L{20 * scale:g} 50Z", "none", fill=fill)
        p.path(f"M{curve}", color)
    p.rect(0, 49.5, p.width, 1.2, p.gradient(("mute", 0), ("mute", 0.8), ("mute", 0)))
    return p.svg()


def ruler(theme, phone):
    p = Picture(440 if phone else 880, 40, theme, "A ruler with a marker that slides along it")
    marks = 36 if phone else 72
    step = (p.width - 8.8) / marks
    p.rect(4, 27, p.width - 8, 1.4, "line")
    for i in range(marks + 1):
        long = i % 6 == 0
        p.rect(
            4 + i * step - 0.6 * (i > 0), 14 if long else 20, 1.3, 13 if long else 7,
            "blue" if long else "mute", opacity=0.95 if long else 0.45,
        )
    start, end = 4 + 6 * step, 4 + (marks - 6) * step
    slide = p.animate(
        f"0%,100%{{transform:translateX({start:.1f}px)}}50%{{transform:translateX({end:.1f}px)}}",
        16, f"transform:translateX({p.width / 2:g}px);animation-timing-function:ease-in-out",
    )
    p.add(f"<g {slide}>")
    p.path("M-6 3h12l-6 8z", "cyan", 1, fill="cyan")
    p.rect(-0.8, 10, 1.6, 21, "cyan")
    p.add("</g>")
    return p.svg()
