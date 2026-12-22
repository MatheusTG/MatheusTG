from drawings.github import CONTRIBUTIONS, number
from drawings.svg import MONO, Picture

STEP = 13.7


def draw(theme, phone, label):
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
