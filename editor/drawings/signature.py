from drawings.svg import EMPTY, Picture


def draw(theme, phone, author):
    if not author:
        return EMPTY
    p = Picture(440 if phone else 880, 34, theme, f"Last edited by {author}")
    p.add(f'<circle cx="8" cy="17" r="3.5" fill="{p.colors["cyan"]}"/>')
    p.text(20, 22, 15, f"Last edited by {author}", "mute")
    return p.svg()
