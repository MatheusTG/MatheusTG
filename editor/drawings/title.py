from drawings.svg import Picture


def underlined(theme, phone, text):
    p = Picture(440 if phone else 880, 48, theme, text)
    p.text(2, 29, 27, text, weight=700)
    p.rect(2, 40, 44, 4, "blue", 2)
    p.dot(55, 42, 2, "cyan")
    return p.svg()


def centered(theme, phone, text):
    p = Picture(440 if phone else 880, 44, theme, text)
    middle = p.width / 2
    p.text(middle, 31, 27, text, weight=700, anchor="middle")
    side = len(text) * 7.4 + 26  # from the middle to where the lines begin
    length = middle - side - 10
    if length > 20:
        p.rect(10, 21.5, length, 1.5, p.gradient(("blue", 0), ("blue", 0.9)))
        p.rect(middle + side, 21.5, length, 1.5, p.gradient(("blue", 0.9), ("blue", 0)))
        p.dot(middle - side, 22.2, 3.5, "cyan")
        p.dot(middle + side, 22.2, 3.5, "cyan")
    return p.svg()


def bars(theme, phone, text):
    p = Picture(440 if phone else 880, 46, theme, text)
    for i, height in enumerate((9, 17, 27, 20, 12)):
        p.rect(2 + i * 7, 37 - height, 5, height, "cyan" if i == 2 else "blue", 1.5)
    p.text(50, 33, 27, text, weight=700)
    p.rect(2, 42, p.width - 4, 1.4, p.gradient(("blue", 0.9), ("blue", 0.08)))
    return p.svg()
