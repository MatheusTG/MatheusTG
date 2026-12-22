from drawings.scenes import DOTS, SCENES, THREADS
from drawings.svg import Picture

# each scene sways for a while and then turns into the next; the last frame closes the loop
SWAY, TURN = 3.2, 4.2
SECONDS = len(SCENES) * (SWAY + TURN)
FRAMES = [scene(sway) for scene in SCENES for sway in (0, 1)]
FRAMES.append(FRAMES[0])
TIMES = [
    (i * (SWAY + TURN) + pause) / SECONDS for i in range(len(SCENES)) for pause in (0, SWAY)
] + [1]
KEY_TIMES = ";".join(f"{time:.4g}" for time in TIMES)
KEY_SPLINES = ";".join([".4 0 .6 1", ".5 0 .3 1"] * len(SCENES))


def path(points):
    # relative steps keep the file small
    points = [(round(x * 10), round(y * 10)) for x, y in points]
    (x, y), steps = points[0], zip(points, points[1:], strict=False)
    moves = " ".join(f"{(b[0] - a[0]) / 10:g} {(b[1] - a[1]) / 10:g}" for a, b in steps)
    return f"M{x / 10:g} {y / 10:g}l{moves}"


THREAD_PATHS = [[path(frame.threads[i]) for frame in FRAMES] for i in range(THREADS)]
DOT_XS = [[f"{round(frame.dots[i][0], 1):g}" for frame in FRAMES] for i in range(DOTS)]
DOT_YS = [[f"{round(frame.dots[i][1], 1):g}" for frame in FRAMES] for i in range(DOTS)]
FILLS = [str(frame.fill) for frame in FRAMES]


def mix(start, end, amount):
    channels = (
        round(int(start[i:i + 2], 16) * (1 - amount) + int(end[i:i + 2], 16) * amount)
        for i in (1, 3, 5)
    )
    return "#" + "".join(f"{channel:02x}" for channel in channels)


def animate(attribute, values, delay):
    return (
        f'<animate attributeName="{attribute}" dur="{SECONDS:g}s" repeatCount="indefinite" '
        f'begin="{delay:g}s" calcMode="spline" keyTimes="{KEY_TIMES}" keySplines="{KEY_SPLINES}" '
        f'values="{";".join(values)}"/>'
    )


def thread(i, colors, moving):
    half = THREADS / 2
    if i < half:
        color = mix(colors["blue"], colors["cyan"], i / half)
    else:
        color = mix(colors["cyan"], colors["indigo"], (i - half) / half * 0.8)
    animation = ""
    if moving:
        delay = -0.045 * i
        animation = animate("d", THREAD_PATHS[i], delay) + animate("fill-opacity", FILLS, delay)
    return (
        f'<path d="{THREAD_PATHS[i][0]}" fill="{colors["card"]}" fill-opacity="{FILLS[0]}" '
        f'stroke="{color}" stroke-width="1.35" stroke-opacity=".82" stroke-linejoin="round">'
        f"{animation}</path>"
    )


def dot(i, colors, moving):
    animation = ""
    if moving:
        delay = -0.03 * i
        animation = animate("cx", DOT_XS[i], delay) + animate("cy", DOT_YS[i], delay)
    return (
        f'<circle cx="{DOT_XS[i][0]}" cy="{DOT_YS[i][0]}" r="4" fill="{colors["ink"]}" '
        f'stroke="{colors["card"]}" stroke-width="1.6">{animation}</circle>'
    )


def threads_and_dots(colors, moving):
    return "".join(
        [thread(i, colors, moving) for i in range(THREADS)]
        + [dot(i, colors, moving) for i in range(DOTS)]
    )


def draw(theme, phone, name, role, tagline):
    width, height = (440, 364) if phone else (880, 310)
    p = Picture(width, height, theme, f"{name}, {role}")
    card, blue = p.colors["card"], p.colors["blue"]
    p.define(f"""\
<clipPath id="corners"><rect width="{width}" height="{height + 14}" rx="14"/></clipPath>
<linearGradient id="vanish" x2="0" y2="1">
<stop offset=".52" stop-color="#fff"/>
<stop offset=".66" stop-color="#fff" stop-opacity=".8"/>
<stop offset=".8" stop-color="#fff" stop-opacity=".4"/>
<stop offset=".91" stop-color="#fff" stop-opacity=".1"/>
<stop offset="1" stop-color="#fff" stop-opacity="0"/>
</linearGradient>
<mask id="bottom"><rect width="{width}" height="{height}" fill="url(#vanish)"/></mask>
<radialGradient id="glow">
<stop stop-color="{blue}" stop-opacity=".22"/>
<stop offset="1" stop-color="{blue}" stop-opacity="0"/>
</radialGradient>
<linearGradient id="behind-text">
<stop offset=".768" stop-color="{card}"/><stop offset="1" stop-color="{card}" stop-opacity="0"/>
</linearGradient>""")
    p.add(f"""\
<g clip-path="url(#corners)"><g mask="url(#bottom)">
<rect width="{width}" height="{height}" fill="{card}"/>
<g{' transform="translate(-440 90)"' if phone else ""}>
<rect x="440" y="-30" width="460" height="340" fill="url(#glow)"/>
<g class="moving">{threads_and_dots(p.colors, moving=True)}</g>
<g class="still">{threads_and_dots(p.colors, moving=False)}</g>
</g>""")
    if not phone:
        p.add(f'<rect width="560" height="{height}" fill="url(#behind-text)"/>')
    p.add("</g></g>")
    if phone:
        p.text(28, 58, 42, name, weight=700)
        y = p.paragraph(28, 92, 24, role, 28, "blue", 700)
        p.paragraph(28, y - 4, 16, tagline, 46, "mute")
    else:
        p.text(40, 118, 52, name, weight=700)
        p.text(40, 158, 24, role, "blue", 700)
        p.text(40, 190, 16.5, tagline, "mute")
    return p.svg()
