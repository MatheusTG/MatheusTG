"""The odd value of a table grows legs and runs away, with a magnifier after it."""

import math

from drawings.story import (
    TURN,
    Caption,
    Story,
    Stroke,
    always,
    arc,
    at_depth,
    between,
    camera,
    during,
    ease,
    evenly,
    follow,
    magnifier,
    morph,
)

FRONT = 0.13  # of the table
CELL = (-0.12, 0)  # where the odd value belongs
RUN = [
    (0, 6.4, CELL),
    (7.9, 8.8, (1, 0.4)),
    (10.9, 11.9, (-1.02, -0.4)),
    (13.9, 32, (0.1, 0.12)),
]
# always late, but for the last time
HUNT = [
    (0, 7.2, (3.4, 0.4, 0.8)),
    (9.5, 10.6, (1, 0.4, 0.8)),
    (12.6, 13.2, (-1.02, -0.4, 0.8)),
    (15.4, 20.8, (0.1, 0.12, 0.8)),
    (22.8, 32, (3.4, 0.4, 0.8)),
]
# left end, height and width of the values
VALUES = [
    (-1.34, 0.76, 0.4), (-0.5, 0.76, 0.55), (0.58, 0.76, 0.5),
    (-1.34, 0.38, 0.46), (-0.5, 0.38, 0.3), (0.58, 0.38, 0.7),
    (-1.34, 0, 0.3), (0.58, 0, 0.42),
    (-1.34, -0.38, 0.5), (-0.5, -0.38, 0.66), (0.58, -0.38, 0.36),
    (-1.34, -0.76, 0.36), (-0.5, -0.76, 0.5), (0.58, -0.76, 0.6),
]
CHECK = [(-0.31, 0.02, FRONT + 0.05), (-0.18, -0.1, FRONT + 0.05), (0.08, 0.14, FRONT + 0.05)]


def see(time):
    yaw = 0.2 * math.sin(TURN * time / 32 + 0.6)
    return camera(yaw, 0.2 + 0.05 * math.sin(TURN * time / 16), 96, 676, 116)


def alive(time):
    return ease(time, 3.8, 5.2) * (1 - ease(time, 21.2, 22.6))


def solved(time):
    return ease(time, 21.8, 22.8) * (1 - ease(time, 30, 31.4))


def place(time):
    return between(follow(RUN, time), CELL, ease(time, 21.2, 22.8))


def turning_angles():
    """The direction of each run, always turning to the same side, and then up."""
    angles = [0]
    for (_, _, (x, y)), (_, _, (next_x, next_y)) in zip(RUN, RUN[1:], strict=False):
        angle = math.atan2(next_y - y, next_x - x)
        angles.append(angles[-1] + (angle - angles[-1]) % TURN)
    return [*angles[1:], TURN + math.pi / 2]


ANGLES = turning_angles()


def direction(time):
    angle = 0
    for (_, leaves, _), target in zip(RUN, ANGLES, strict=False):
        if leaves < RUN[-1][1]:
            angle += (target - angle) * ease(time, leaves - 0.5, leaves + 0.25)
    return angle + (ANGLES[-1] - angle) * ease(time, 14, 15.4)


def walking(time):
    runs = sum(
        during(time, leaves, arrives, 0.3)
        for (_, leaves, _), (arrives, _, _) in zip(RUN, RUN[1:], strict=False)
    )
    return runs + 0.55 * during(time, 5, 6.4) + 0.4 * during(time, 16.6, 20.6)


def on_bug(time, line, value):
    """A line of the bug, which faces right, and where its points are in the value of the cell."""
    angle, (x, y) = direction(time), place(time)
    size = 0.29 * (1 + 0.55 * during(time, 15.6, 21, 0.6))
    cos, sin = math.cos(angle) * size, math.sin(angle) * size
    z = FRONT + 0.03 + 0.22 * alive(time)
    body = [(x + u * cos - v * sin, y + u * sin + v * cos, z) for u, v in line]
    return morph([(x + u, y, FRONT + 0.03) for u in value], body, alive(time))


def table():
    def box(z):
        outline = [(-1.5, -0.95), (1.5, -0.95), (1.5, 0.95), (-1.5, 0.95), (-1.5, -0.95)]
        return at_depth(outline, z)

    corners = [(x, y) for x in (-1.5, 1.5) for y in (-0.95, 0.95)]
    grid = [[(-1.5, y), (1.5, y)] for y in (0.57, 0.19, -0.19, -0.57)]
    grid += [[(x, -0.95), (x, 0.95)] for x in (-0.66, 0.42)]
    return [
        Stroke(always([box(-FRONT)]), "blue", always(0.45)),
        *(
            Stroke(always([[(x, y, -FRONT), (x, y, FRONT)]]), "blue", always(0.7))
            for x, y in corners
        ),
        Stroke(always([box(FRONT)]), "blue", fill=always(0.1)),
        *(
            Stroke(always([at_depth(line, FRONT)]), 0.3 + i * 0.08, always(0.6), width=1.6)
            for i, line in enumerate(grid)
        ),
    ]


def value(i):
    """The values that the bug steps on stay crooked until it is caught."""
    left, y, width = VALUES[i]
    x = left + width / 2
    distance, hit = min(
        (math.dist(place(tenth / 10), (x, y)), tenth / 10) for tenth in range(64, 140)
    )
    crooked = (0.75 if i % 2 else -0.6) * max(0, min(1, 1.5 - distance / 0.3))

    def lines(time):
        angle = crooked * ease(time, hit - 0.1, hit + 0.3)
        angle *= 1 - ease(time, 22.8 + i * 0.08, 23.8 + i * 0.08)
        u, v = math.cos(angle) * width / 2, math.sin(angle) * width / 2
        y_now = y - abs(angle) * 0.06
        return [[(x + side * u, y_now + side * v, FRONT + 0.01) for side in (-1, 1)]]

    return Stroke(lines, "cyan", always(0.9), width=2.6)


def leg(side, j):
    x, spread = (-0.5, 0.05, 0.5)[j], j - 1
    phase = math.pi * ((j + (side > 0)) % 2)

    def lines(time):
        swing = 0.3 * math.sin(TURN * 1.5 * time + phase) * walking(time)
        knee = (x + spread * 0.22 + swing * 0.5, 0.78 * side)
        foot = (x + spread * 0.5 + swing, 1.12 * side)
        return [on_bug(time, [(x, 0.3 * side), knee, foot], (-0.3, 0, 0.3))]

    return Stroke(lines, "coral", alive, width=2.4)


def antenna(side):
    def lines(time):
        tip = (1.72, (0.4 + 0.1 * math.sin(TURN * 0.8 * time)) * side)
        return [on_bug(time, [(1.12, 0.12 * side), (1.4, 0.34 * side), tip], (-0.3, 0, 0.3))]

    return Stroke(lines, "coral", alive, width=2)


def body(time):
    """The value of the cell, the body of the bug and, in the end, the check mark."""
    shell = arc(0, 0, 0.78, math.pi, 3 * math.pi, 24, 0.5)
    value = [0.3 - 0.6 * abs(1 - i / 12) for i in range(25)]
    check = evenly(CHECK, 13)
    return [morph(on_bug(time, shell, value), check + check[-2::-1], solved(time))]


def bug():
    head = arc(0.95, 0, 0.27, 0, TURN, 12)
    return [
        *(leg(side, j) for side in (-1, 1) for j in range(3)),
        *(antenna(side) for side in (-1, 1)),
        Stroke(
            lambda time: [on_bug(time, head, [0] * len(head))],
            "coral", alive, lambda time: 0.5 * alive(time), 2.4,
        ),
        Stroke(
            body, "coral", fill=lambda time: 0.4 * alive(time), width=4.4, turns=("cyan", solved)
        ),
        Stroke(
            lambda time: [on_bug(time, [(-0.74, 0), (0.68, 0)], (-0.3, 0.3))],
            "coral", lambda time: 0.8 * alive(time), width=1.8,
        ),
    ]


STORY = Story(
    "a bug runs across a table, with a magnifier after it",
    seconds=32,
    still=18,
    see=see,
    strokes=[
        *table(),
        *(value(i) for i in range(len(VALUES))),
        *bug(),
        *magnifier(lambda t: follow(HUNT, t), lambda t: during(t, 7.4, 22.6, 0.7), 0.56),
    ],
    captions=[
        Caption(694, 38, "I'm a feature!", "coral", lambda t: during(t, 16.4, 20.8), bubble=True),
        Caption(676, 232, "0 bugs left", "cyan", lambda t: during(t, 23.6, 31.2)),
        Caption(735, 232, "…for now", "coral", lambda t: during(t, 27, 31.2), anchor="start"),
    ],
)
