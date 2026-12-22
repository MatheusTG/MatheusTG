from drawings.svg import Picture


def draw(theme, phone, text):
    p = Picture(440 if phone else 880, 48, theme, text)
    p.text(2, 29, 27, text, weight=700)
    p.rect(2, 40, 44, 4, "blue", 2)
    p.dot(55, 42, 2, "cyan")
    return p.svg()
