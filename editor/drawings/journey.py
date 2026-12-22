from drawings.svg import Picture


def draw(theme, phone):
    p = Picture(
        440 if phone else 880, 416 if phone else 226, theme,
        "Journey from 2021 to 2026: study, research and work",
    )
    p.rect(0, 0, p.width, p.height, "card", 14)
    if phone:
        draw_narrow(p)
    else:
        draw_wide(p)
    return p.svg()


def draw_narrow(p):
    def x_of(year):
        return 28 + (year - 2021) * 64

    for year in range(2021, 2027):
        p.text(x_of(year), 38, 17, f"’{year % 100}", "blue", 700)
        p.path(f"M{x_of(year)} 50V396", "line", 1, opacity=0.7)

    p.text(x_of(2021.5) - 6, 78, 17, "First code, Python", weight=600)
    p.dot(x_of(2021.5), 94, 6, "blue")

    rows = [
        ("Technical degree in IT, UTFPR", 2022.17, 2025.98, "mute"),
        ("Research: data quality, Python", 2022.33, 2023.33, "blue"),
        ("Full-stack intern, For Makers", 2024.17, 2025.5, "mute"),
        ("B.Sc. Computer Science, UTFPR", 2026.17, 2027, "mute"),
        ("Research: data profiling, C++", 2026.25, 2027, "blue"),
    ]
    for i, (name, start, end, color) in enumerate(rows, start=1):
        y = 78 + i * 57
        if start > 2023:
            p.text(412, y, 17, name, weight=600, anchor="end")
        else:
            p.text(x_of(start), y, 17, name, weight=600)
        width = x_of(end) - x_of(start)
        p.rect(x_of(start), y + 9, width, 14, color, 5, 0.55 if color == "mute" else 1)


def draw_wide(p):
    def x_of(year):
        return round(118 + (year - 2021) * 121, 1)

    def bar(start, end, y, name, research=False):
        p.rect(x_of(start), y, x_of(end) - x_of(start), 32, "blue" if research else "line", 7)
        p.text(x_of(start) + 12, y + 21, 15, name, "card" if research else "ink", 600)

    for year in range(2021, 2027):
        p.text(x_of(year), 30, 15, str(year), "blue", 700)
        p.path(f"M{x_of(year)} 40V206", "line", 1, opacity=0.7)
    for name, y in (("Study", 71), ("Research", 122), ("Work", 189)):
        p.text(24, y, 15, name, "mute", 700)

    p.dot(x_of(2021.5), 66, 6, "blue")
    p.text(x_of(2021) + 8, 92, 13.5, "First code, Python", "mute")
    bar(2022.17, 2025.98, 50, "Technical degree in IT, with high school")
    bar(2026.17, 2027, 50, "B.Sc. CS")

    bar(2022.33, 2023.33, 101, "Fellowship", research=True)
    bar(2026.25, 2027, 101, "Fellow", research=True)
    gap = 'stroke-dasharray="2 7"'
    p.path(f"M{x_of(2023.33) + 8} 117H{x_of(2026.25) - 8}", "blue", 1.6, extra=gap)
    p.text(x_of(2022.33), 151, 13.5, "Denial constraints in Python", "mute")
    p.text(x_of(2027), 151, 13.5, "Data profiling in C++", "mute", anchor="end")

    bar(2024.17, 2025.5, 168, "Full-stack intern")
    p.text(x_of(2025.5) + 12, 189, 13.5, "For Makers", "mute")
