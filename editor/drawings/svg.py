import base64
from functools import cache
from html import escape
from pathlib import Path
from textwrap import wrap

COLORS = {
    "dark": {
        "card": "#0f1726", "blue": "#4f8dff", "cyan": "#22d3ee",
        "indigo": "#9aa5ff", "ink": "#e6edf3", "mute": "#93a3bb",
    },
    "light": {
        "card": "#f3f7ff", "blue": "#1f6feb", "cyan": "#0a7f9c",
        "indigo": "#4a55c9", "ink": "#0f1726", "mute": "#4a5a73",
    },
}
EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'
LESS_MOTION = (
    ".still{display:none}@media (prefers-reduced-motion:reduce){"
    "*{animation:none!important}.moving{display:none}.still{display:inline}}"
)


@cache
def font_face(font):
    # an SVG shown through <img> can't load external fonts, so they go inside the file
    data = base64.b64encode((Path(__file__).parent / f"fonts/{font}.woff2").read_bytes()).decode()
    return (
        f"@font-face{{font-family:{font};font-weight:100 900;"
        f"src:url(data:font/woff2;base64,{data}) format('woff2')}}"
    )


class Picture:
    def __init__(self, width, height, theme, title):
        self.width = width
        self.height = height
        self.colors = COLORS[theme]
        self.title = title
        self.definitions = []
        self.parts = []
        self.fonts = set()

    def define(self, markup):
        self.definitions.append(markup)

    def add(self, markup):
        self.parts.append(markup)

    def text(self, x, y, size, content, color="ink", weight=500):
        self.fonts.add("space-grotesk")
        self.add(
            f'<text x="{x:g}" y="{y:g}" font-family="space-grotesk,sans-serif" '
            f'font-size="{size:g}" font-weight="{weight}" fill="{self.colors[color]}">'
            f"{escape(content)}</text>"
        )

    def paragraph(self, x, y, size, content, letters, color="ink", weight=500):
        """Breaks lines to fit that many letters, and returns where the next line would go."""
        for line in wrap(content, letters):
            self.text(x, y, size, line, color, weight)
            y += size * 1.4
        return y

    def svg(self):
        fonts = "".join(font_face(font) for font in sorted(self.fonts))
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.width} {self.height}" '
            f'width="{self.width}" height="{self.height}" role="img">'
            f"<title>{escape(self.title)}</title><style>{fonts}{LESS_MOTION}</style>"
            f"<defs>{''.join(self.definitions)}</defs>{''.join(self.parts)}</svg>\n"
        )
