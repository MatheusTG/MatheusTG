"""What the animated stories of the banner share: strokes in space, seen by a camera that moves.

A story is written as functions of the time. Each stroke is sampled a few times per second, and only
the samples that a straight line between their neighbors would miss go into the file.
"""

import math
from collections.abc import Callable
from dataclasses import dataclass, field

from drawings.svg import MONO

STEP = 0.16  # seconds between samples
TURN = 2 * math.pi


def ease(time, start, end):
    """Goes smoothly from 0, at the start, to 1, at the end."""
    k = max(0, min(1, (time - start) / (end - start)))
    return k * k * k * (k * (6 * k - 15) + 10)


def during(time, start, end, fade=0.4):
    """1 between the start and the end, and 0 outside."""
    return ease(time, start, start + fade) * (1 - ease(time, end - fade, end))


def between(a, b, amount):
    return tuple(u + (v - u) * amount for u, v in zip(a, b, strict=True))


def morph(line, other, amount):
    return [between(a, b, amount) for a, b in zip(line, other, strict=True)]


def follow(stops, time):
    """Where something is, from stops with the time it arrives, the time it leaves and the place."""
    for (_, leaves, place), (arrives, _, following) in zip(stops, stops[1:], strict=False):
        if time < arrives:
            return between(place, following, ease(time, leaves, arrives))
    return stops[-1][2]


def arc(x, y, radius, start, end, steps, radius_y=None):
    angles = [start + (end - start) * i / steps for i in range(steps + 1)]
    return [
        (x + radius * math.cos(a), y + (radius_y or radius) * math.sin(a)) for a in angles
    ]


def at_depth(line, z):
    return [(x, y, z) for x, y in line]


def evenly(line, count):
    """The same line with this many points, evenly spaced, but keeping its corners."""
    walked = [0]
    for a, b in zip(line, line[1:], strict=False):
        walked.append(walked[-1] + math.dist(a, b))
    points, side = [], 0
    for i in range(count):
        target = walked[-1] * i / (count - 1)
        while side < len(line) - 2 and walked[side + 1] < target:
            side += 1
        length = walked[side + 1] - walked[side] or 1
        points.append(between(line[side], line[side + 1], (target - walked[side]) / length))
    corners = zip(line, line[1:], line[2:], walked[1:], strict=False)
    for before, corner, after, distance in corners:
        u = [b - a for a, b in zip(before, corner, strict=True)]
        v = [b - a for a, b in zip(corner, after, strict=True)]
        size = math.hypot(*u) * math.hypot(*v)
        if size and sum(a * b for a, b in zip(u, v, strict=True)) / size < 0.85:
            points[round(distance / walked[-1] * (count - 1))] = corner
    return points


def camera(yaw, tilt, scale, x, y, distance=6):
    """Returns the function that takes a point in space to the picture."""
    cos_yaw, sin_yaw, cos_tilt, sin_tilt = (
        math.cos(yaw), math.sin(yaw), math.cos(tilt), math.sin(tilt)
    )

    def see(px, py, pz):
        px, pz = px * cos_yaw - pz * sin_yaw, px * sin_yaw + pz * cos_yaw
        py, pz = py * cos_tilt - pz * sin_tilt, py * sin_tilt + pz * cos_tilt
        closer = distance / (distance - pz)
        return x + scale * px * closer, y - scale * py * closer

    return see


def always(value):
    return lambda time: value


@dataclass(frozen=True)
class Stroke:
    lines: Callable  # the lines at a given time, always with the same number of points
    color: str | float  # a name, or a place between blue, cyan and indigo, from 0 to 1
    opacity: Callable = always(1)
    fill: Callable = always(0)
    width: float = 2.2
    turns: tuple[str, Callable] | None = None  # another color, and how much of it at a given time


@dataclass(frozen=True)
class Caption:
    x: float
    y: float
    content: str
    color: str
    shown: Callable
    anchor: str = "middle"
    bubble: bool = False


def mix(start, end, amount):
    channels = (
        round(int(start[i:i + 2], 16) * (1 - amount) + int(end[i:i + 2], 16) * amount)
        for i in (1, 3, 5)
    )
    return "#" + "".join(f"{channel:02x}" for channel in channels)


def shade(colors, color):
    if isinstance(color, str):
        return colors[color]
    if color < 0.5:
        return mix(colors["blue"], colors["cyan"], color * 2)
    return mix(colors["cyan"], colors["indigo"], (color - 0.5) * 1.6)


def needed(times, rows, tolerance):
    """The samples to keep, so that no value is further than the tolerance from where it should."""
    keep, parts = {0, len(times) - 1}, [(0, len(times) - 1)]
    while parts:
        first, last = parts.pop()
        worst, where = tolerance, None
        for i in range(first + 1, last):
            k = (times[i] - times[first]) / (times[last] - times[first])
            error = max(
                abs(a + (b - a) * k - value)
                for a, b, value in zip(rows[first], rows[last], rows[i], strict=True)
            )
            if error > worst:
                worst, where = error, i
        if where:
            keep.add(where)
            parts += [(first, where), (where, last)]
    return sorted(keep)


def path(row, sizes):
    # relative steps keep the file small
    d, start = [], 0
    for size in sizes:
        points = [
            (round(row[i] * 10), round(row[i + 1] * 10))
            for i in range(start, start + 2 * size, 2)
        ]
        start += 2 * size
        moves = " ".join(
            f"{(b[0] - a[0]) / 10:g} {(b[1] - a[1]) / 10:g}"
            for a, b in zip(points, points[1:], strict=False)
        )
        d.append(f"M{points[0][0] / 10:g} {points[0][1] / 10:g}l{moves}")
    return "".join(d)


def short(row):
    return f"{row[0]:.2g}"


@dataclass
class Story:
    title: str
    seconds: float
    still: float  # the moment shown to who asks for less motion
    see: Callable  # the camera at a given time
    strokes: list[Stroke] = field(default_factory=list)
    captions: list[Caption] = field(default_factory=list)

    def __post_init__(self):
        count = round(self.seconds / STEP)
        self.times = [self.seconds * i / count for i in range(count + 1)]
        self.cameras = [self.see(time) for time in self.times]
        self.drawn = {}  # the lines don't depend on the colors or texts, so they are drawn once

    def draw(self, colors, moving):
        if moving not in self.drawn:
            self.drawn[moving] = [self.trace(stroke, moving) for stroke in self.strokes]
        traced = zip(self.strokes, self.drawn[moving], strict=True)
        return "".join(self.paint(stroke, *lines, colors) for stroke, lines in traced)

    def animate(self, attribute, rows, tolerance, write=short):
        kept = needed(self.times, rows, tolerance)
        if len(kept) == 2 and math.dist(rows[0], rows[-1]) <= tolerance:
            return ""
        moments = ";".join(f"{self.times[i] / self.seconds:.4g}" for i in kept)
        return (
            f'<animate attributeName="{attribute}" dur="{self.seconds:g}s" '
            f'repeatCount="indefinite" keyTimes="{moments}" '
            f'values="{";".join(write(rows[i]) for i in kept)}"/>'
        )

    def trace(self, stroke, moving):
        """Everything about a stroke but its color: attributes, animations and turns of color."""
        times, cameras = self.times, self.cameras
        if not moving:
            times, cameras = [self.still], [self.see(self.still)]
        rows, sizes = [], []
        for time, see in zip(times, cameras, strict=True):
            lines = stroke.lines(time)
            sizes = [len(line) for line in lines]
            rows.append([value for line in lines for point in line for value in see(*point)])
        looks = {
            "stroke-opacity": [(stroke.opacity(time),) for time in times],
            "fill-opacity": [(stroke.fill(time),) for time in times],
        }
        attributes = f'd="{path(rows[0], sizes)}"' + "".join(
            f' {name}="{short(values[0])}"' for name, values in looks.items()
        )
        turned = [(stroke.turns[1](time),) for time in times] if stroke.turns else [(0,)]
        animations = ""
        if moving:
            animations = self.animate("d", rows, 0.3, lambda row: path(row, sizes)) + "".join(
                self.animate(name, values, 0.015) for name, values in looks.items()
            )
        return attributes, animations, turned

    def paint(self, stroke, attributes, animations, turned, colors):
        color = shade(colors, stroke.color)
        if stroke.turns:
            def tint(row):
                return mix(shade(colors, stroke.color), colors[stroke.turns[0]], row[0])

            color = tint(turned[0])
            if len(turned) > 1:
                animations += "".join(
                    self.animate(name, turned, 0.02, tint) for name in ("stroke", "fill")
                )
        return (
            f'<path {attributes} fill="{color}" fill-rule="evenodd" stroke="{color}" '
            f'stroke-width="{stroke.width:g}" stroke-linecap="round" stroke-linejoin="round">'
            f"{animations}</path>"
        )

    def write(self, picture, moving):
        for caption in self.captions:
            shown = [(caption.shown(time),) for time in self.times]
            opacity = short(shown[0]) if moving else short((caption.shown(self.still),))
            animation = self.animate("opacity", shown, 0.02) if moving else ""
            picture.add(f'<g opacity="{opacity}">{animation}')
            x, y, size = caption.x, caption.y, 16 if caption.bubble else 15
            if caption.bubble:
                width = len(caption.content) * size * 0.6 + 24
                color = picture.colors[caption.color]
                picture.rect(
                    x - width / 2, y - size - 5, width, size + 16, "card", 9,
                    extra=f'stroke="{color}" stroke-width="1.8"',
                )
                tail = f"M{x - 8:g} {y + 10.2:g}l-4 10.8l18-10.8"
                picture.path(tail, caption.color, 1.8, picture.colors["card"])
            picture.text(x, y, size, caption.content, caption.color, 700, caption.anchor, MONO)
            picture.add("</g>")


def magnifier(place, shown, radius):
    """The strokes of a magnifier with its center in the place of each moment."""
    slope = math.sqrt(0.5)
    near, far = radius + 0.14, radius + 0.72
    ends = [(near, 1), (far, 1), (far + 0.06, 0), (far, -1), (near, -1), (near, 1)]
    handle = [
        ((along + side * 0.075) * slope, (side * 0.075 - along) * slope) for along, side in ends
    ]
    neck = [(radius * slope, -radius * slope), (near * slope, -near * slope)]
    parts = [
        (at_depth(arc(0, 0, radius, 0, TURN, 40), 0), 3, 0.1),
        (at_depth(arc(0, 0, radius, 0, TURN, 40), -0.1), 1.5, 0),
        (at_depth(arc(0, 0, radius - 0.1, 2, 2.9, 8), 0.02), 2, 0),
        (at_depth(neck, -0.05), 3, 0),
        (at_depth(handle, -0.05), 2.4, 0.25),
    ]

    def part(line, width, fill):
        def lines(time):
            x, y, z = place(time)
            return [[(x + px, y + py, z + pz) for px, py, pz in line]]

        return Stroke(lines, "cyan", shown, lambda time: fill * shown(time), width)

    return [part(*each) for each in parts]
