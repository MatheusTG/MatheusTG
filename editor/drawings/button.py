from drawings.svg import Picture


def draw(theme, phone, label):
    width = round(36 + len(label) * 8.3)
    p = Picture(width, 30, theme, label)
    p.box(1, 1, width - 2, 28, 14, "none")
    p.text(width / 2, 20, 14.5, label, "blue", 600, "middle")
    return p.svg()
