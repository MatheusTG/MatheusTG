from drawings.svg import Picture


def pill(theme, phone, label):
    width = round(36 + len(label) * 8.3)
    p = Picture(width, 30, theme, label)
    p.box(1, 1, width - 2, 28, 14, "none")
    p.text(width / 2, 20, 14.5, label, "blue", 600, "middle")
    return p.svg()


def filled(theme, phone, label):
    width = round(36 + len(label) * 8.3)
    p = Picture(width, 30, theme, label)
    p.rect(1, 1, width - 2, 28, "blue", 8)
    p.text(width / 2, 20, 14.5, label, "on-blue", 600, "middle")
    return p.svg()


def underlined(theme, phone, label):
    width = round(14 + len(label) * 8.6)
    p = Picture(width, 30, theme, label)
    p.text(width / 2, 19, 15, label, "ink", 600, "middle")
    p.rect(5, 25, width - 10, 2, "blue", 1)
    return p.svg()
