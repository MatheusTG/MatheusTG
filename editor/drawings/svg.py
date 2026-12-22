import base64
from functools import cache
from html import escape
from pathlib import Path
from textwrap import wrap

COLORS = {
    "dark": {
        "card": "#0f1726", "soft": "#17233a", "line": "#26364f",
        "blue": "#4f8dff", "cyan": "#22d3ee", "indigo": "#9aa5ff", "coral": "#ff6b6b",
        "ink": "#e6edf3", "mute": "#93a3bb", "on-blue": "#07101f",
    },
    "light": {
        "card": "#f3f7ff", "soft": "#ffffff", "line": "#c9d8f0",
        "blue": "#1f6feb", "cyan": "#0a7f9c", "indigo": "#4a55c9", "coral": "#d93a40",
        "ink": "#0f1726", "mute": "#4a5a73", "on-blue": "#ffffff",
    },
}
SANS, MONO = "space-grotesk,sans-serif", "jetbrains-mono,monospace"
SERIF, ITALIC = "newsreader,serif", "newsreader-italic,serif"
SPACE_BELOW = 10  # GitHub removes styles, so the space between pieces comes in the image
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
        self.theme = theme
        self.colors = COLORS[theme]
        self.title = title
        self.definitions = []
        self.parts = []
        self.animations = []
        self.fonts = set()

    def define(self, markup):
        self.definitions.append(markup)

    def gradient(self, *stops, down=False):
        """Each stop is a color and its opacity. Returns what goes in "fill"."""
        name = f"gradient-{len(self.definitions)}"
        marks = "".join(
            f'<stop offset="{i / (len(stops) - 1):g}" stop-color="{self.colors[color]}" '
            f'stop-opacity="{opacity:g}"/>'
            for i, (color, opacity) in enumerate(stops)
        )
        end = 'x2="0" y2="1"' if down else 'x2="1" y2="0"'
        self.define(f'<linearGradient id="{name}" {end}>{marks}</linearGradient>')
        return f"url(#{name})"

    def add(self, markup):
        self.parts.append(markup)

    def rect(self, x, y, width, height, color, radius=0, opacity=1, extra=""):
        self.add(
            f'<rect x="{x:g}" y="{y:g}" width="{width:g}" height="{height:g}" rx="{radius:g}" '
            f'fill="{self.colors.get(color, color)}" opacity="{opacity:g}" {extra}/>'
        )

    def box(self, x, y, width, height, radius, color="card"):
        self.add(
            f'<rect x="{x:g}" y="{y:g}" width="{width:g}" height="{height:g}" rx="{radius:g}" '
            f'fill="{self.colors.get(color, color)}" stroke="{self.colors["line"]}"/>'
        )

    def dot(self, x, y, radius, color, opacity=1):
        self.add(
            f'<circle cx="{x:g}" cy="{y:g}" r="{radius:g}" fill="{self.colors[color]}" '
            f'opacity="{opacity:g}"/>'
        )

    def path(self, d, color, stroke=1.5, fill="none", opacity=1, extra=""):
        self.add(
            f'<path d="{d}" fill="{self.colors.get(fill, fill)}" '
            f'stroke="{self.colors.get(color, color)}" stroke-width="{stroke:g}" '
            f'opacity="{opacity:g}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'
        )

    def pulse(self, x, y, color, radius=9):
        beat = self.animate(
            "0%,100%{transform:scale(.6);opacity:1}50%{transform:scale(1.4);opacity:.15}", 4,
            "transform-box:fill-box;transform-origin:center;animation-timing-function:ease-in-out",
        )
        self.add(
            f'<circle cx="{x:g}" cy="{y:g}" r="{radius:g}" fill="none" '
            f'stroke="{self.colors[color]}" stroke-width="1.5" {beat}/>'
        )
        self.dot(x, y, 4, color)

    def text(self, x, y, size, content, color="ink", weight=500, anchor="start", font=SANS):
        self.colored_text(x, y, size, [(content, color)], weight, anchor, font)

    def colored_text(self, x, y, size, pieces, weight=500, anchor="start", font=SANS):
        self.fonts.add(font.split(",")[0])
        spans = "".join(
            f'<tspan fill="{self.colors[color]}">{escape(content)}</tspan>'
            for content, color in pieces
        )
        self.add(
            f'<text x="{x:g}" y="{y:g}" font-family="{font}" font-size="{size:g}" '
            f'font-weight="{weight}" text-anchor="{anchor}">{spans}</text>'
        )

    def animate(self, frames, seconds, style=""):
        """Returns the class that plays these CSS keyframes over and over."""
        name = f"motion-{len(self.animations)}"
        self.animations.append(
            f"@keyframes {name}{{{frames}}}"
            f".{name}{{animation:{name} {seconds:g}s linear infinite;{style}}}"
        )
        return f'class="{name}"'

    def paragraph(self, x, y, size, content, letters, color="ink", weight=500, max_lines=None):
        """Breaks lines to fit that many letters, and returns where the next line would go."""
        for line in wrap(content, letters, max_lines=max_lines, placeholder="…"):
            self.text(x, y, size, line, color, weight)
            y += size * 1.4
        return y

    def svg(self):
        height = self.height + SPACE_BELOW
        css = "".join([*map(font_face, sorted(self.fonts)), *self.animations, LESS_MOTION])
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.width} {height}" '
            f'width="{self.width}" height="{height}" role="img">'
            f"<title>{escape(self.title)}</title><style>{css}</style>"
            f"<defs>{''.join(self.definitions)}</defs>{''.join(self.parts)}</svg>\n"
        )
