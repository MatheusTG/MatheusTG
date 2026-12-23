"""A laptop opens, cleans a file, says hi to the visitor, winks and closes."""

import math

from drawings.story import TURN, Story, Stroke, always, arc, between, camera, during, ease, morph

FLOOR, HINGE = -0.86, -0.62  # height of the keyboard, and depth where the screen starts
HALF = 1.42  # of the width
LETTER = 4.9  # width of a letter and the space after it


def arch(x):
    return [(x, 4), (x, 0)], [(x, 2.6), *arc(2, 2.4, 1.5, math.pi, 0, 6, 1.6), (3.5, 0)]


ROUND = arc(1.9, 2, 1.6, 0, TURN, 10, 2)
# letters of a single stroke, 4 wide and 6 high
LETTERS = {
    "$": [
        [
            (3.5, 4.4), (2.6, 5.1), (1.3, 5.1), (0.5, 4.1), (1.2, 3.2), (2.8, 2.8), (3.5, 1.8),
            (2.7, 0.9), (1.3, 0.9), (0.5, 1.6),
        ],
        [(2, 6), (2, 0)],
    ],
    "0": [arc(2, 3, 1.6, 0, TURN, 12, 3)],
    "1": [[(0.8, 4.8), (2.1, 6), (2.1, 0)], [(0.8, 0), (3.4, 0)]],
    "a": [ROUND, [(3.6, 4), (3.6, 0)]],
    "c": [arc(2.2, 2, 1.8, 0.9, TURN - 0.9, 8, 2)],
    "d": [ROUND, [(3.6, 6), (3.6, 0)]],
    "e": [[(0.4, 2.1), (3.7, 2.1), *arc(2, 2, 1.7, 0.05, TURN - 0.8, 9, 2)]],
    "h": [[(0.5, 6), (0.5, 0)], arch(0.5)[1]],
    "i": [[(1, 4), (2, 4), (2, 0)], [(2, 5.6), (2, 5.8)]],
    "l": [[(2, 6), (2, 0.6), (2.8, 0)]],
    "n": [*arch(0.5)],
    "o": [arc(2, 2, 1.7, TURN / 4, TURN * 5 / 4, 10, 2)],
    "r": [[(0.8, 4), (0.8, 0)], [(0.8, 2.4), (1.8, 3.8), (3.4, 3.8)]],
    "s": [[
        (3.4, 3.4), (2.6, 4), (1.3, 4), (0.6, 3.2), (1.2, 2.3), (2.8, 1.8), (3.4, 0.9), (2.7, 0),
        (1.2, 0), (0.5, 0.6),
    ]],
    "t": [[(1.6, 5.4), (1.6, 0.8), (2.4, 0), (3.3, 0.1)], [(0.4, 4), (3.2, 4)]],
    "v": [[(0.4, 4), (2, 0), (3.6, 4)]],
    ".": [[(2, 0), (2, 0.3)]],
    ",": [[(2.1, 0.4), (1.6, -0.9)]],
    "!": [[(2, 6), (2, 1.8)], [(2, 0), (2, 0.3)]],
}


def see(time):
    working, opened = during(time, 3, 24, 3), during(time, 1.5, 25.5, 3)
    yaw = 0.1 + 0.5 * math.cos(TURN * time / 30) * (1 - 0.72 * working)
    return camera(yaw, 0.3 - 0.1 * opened, 98, 676, 122)


def on_screen(time, line, above=0.02):
    """The screen turns around the hinge, and nods while it says hi."""
    nod = 0.07 * math.sin(TURN * 0.9 * (time - 16)) * during(time, 16, 18.4)
    angle = 0.02 + (1.78 + nod) * ease(time, 0.8, 3.4) * (1 - ease(time, 25.4, 28.4))
    cos, sin = math.cos(angle), math.sin(angle)
    return [
        (x, FLOOR + 0.1 + y * sin - above * cos, HINGE + y * cos + above * sin) for x, y in line
    ]


def rounded(left, bottom, right, top, cut=0.09):
    return [
        (left + cut, bottom), (right - cut, bottom), (right, bottom + cut), (right, top - cut),
        (right - cut, top), (left + cut, top), (left, top - cut), (left, bottom + cut),
        (left + cut, bottom),
    ]


def lit(time):
    return ease(time, 2.6, 3.4) * (1 - ease(time, 25.2, 26))


def smiling(time):
    return ease(time, 14, 15.4) * (1 - ease(time, 24, 25.2))


def loaded(time):
    return ease(time, 6.3, 6.8) * (1 - ease(time, 24.8, 25.6))


def winking(time):
    return during(time, 19.2, 20.9, 0.3)


def keyboard():
    def lying(line, y):
        return always([[(x, y, z) for x, z in line]])

    base = rounded(-HALF, HINGE, HALF, 1)
    sides = [(x, z) for x in (-HALF, HALF) for z in (HINGE + 0.09, 0.91)]

    def row(i):
        y, z = FLOOR + 0.01, HINGE + 0.2 + i * 0.19
        lefts = [-1.24 + key * 0.213 + i * 0.02 for key in range(12)]
        keys = always([[(x, y, z), (x + 0.13, y, z)] for x in lefts])
        return Stroke(keys, 0.35 + i * 0.12, always(0.75), width=3)

    return [
        Stroke(lying(base, FLOOR - 0.1), "blue", always(0.5), always(0.05), 1.8),
        *(
            Stroke(always([[(x, FLOOR - 0.1, z), (x, FLOOR, z)]]), "blue", always(0.6), width=1.8)
            for x, z in sides
        ),
        Stroke(lying(base, FLOOR), "blue", fill=always(0.16), width=2.4),
        *(row(i) for i in range(4)),
        Stroke(
            lying(rounded(-0.4, 0.42, 0.4, 0.88, 0.05), FLOOR + 0.01),
            "cyan", always(0.7), always(0.08), 1.6,
        ),
    ]


def screen():
    lid, glass = rounded(-HALF, 0, HALF, 1.76), rounded(-1.3, 0.12, 1.3, 1.64, 0.06)
    return [
        Stroke(lambda time: [on_screen(time, lid, -0.05)], "blue", always(0.5), always(0.05), 1.8),
        Stroke(lambda time: [on_screen(time, lid)], "blue", fill=always(0.14), width=2.4),
        Stroke(
            lambda time: [on_screen(time, glass, 0.03)],
            "cyan", lambda time: 0.2 + 0.35 * lit(time), lambda time: 0.1 * lit(time), 1.4,
        ),
    ]


def typed(content, x, y, size, color, start, end, pace=0.13, width=2.2):
    """One stroke for each letter, which shows up when it is typed."""

    def letter(i, shape):
        lines = [[(x + (i * LETTER + u) * size, y + v * size) for u, v in line] for line in shape]
        when = start + i * pace
        return Stroke(
            lambda time: [on_screen(time, line, 0.04) for line in lines],
            color,
            lambda time: ease(time, when, when + 0.16) * (1 - ease(time, end, end + 0.4)),
            width=width,
        )

    return [letter(i, LETTERS[char]) for i, char in enumerate(content) if char != " "]


def bar(time):
    """The outline of the progress bar, which bends into the smile."""
    steps = [i / 12 for i in range(13)]
    box = [(-1.16 + 2.32 * k, 1.06) for k in steps] + [(1.16 - 2.32 * k, 0.88) for k in steps]

    def lip(depth):
        angles = [-1.15 + 2.3 * k for k in steps]
        return [(0.42 * math.sin(a), 0.82 - depth * math.cos(a)) for a in angles]

    smile = lip(0.36) + lip(0.41)[::-1]
    return [on_screen(time, morph(box + box[:1], smile + smile[:1], smiling(time)), 0.04)]


def progress(time):
    """It stops at the error, goes on when it is fixed, and becomes the left eye."""
    done = 0.02 + 0.98 * (
        0.55 * ease(time, 6.9, 7.9) + 0.25 * ease(time, 8.2, 9) + 0.2 * ease(time, 11.2, 11.9)
    )
    start = between((-1.08, 0.97), (-0.42, 1.04), smiling(time))
    end = between((-1.08 + 2.16 * done, 0.97), (-0.42, 1.26), smiling(time))
    return [on_screen(time, [start, end], 0.05)]


def right_eye(time):
    opened = [(0.42, 1.04 + 0.055 * i) for i in range(5)]
    winked = [(0.27, 1.12), (0.345, 1.165), (0.42, 1.19), (0.495, 1.165), (0.57, 1.12)]
    return [on_screen(time, morph(opened, winked, winking(time)), 0.05)]


STORY = Story(
    "a laptop cleans a file and says hi to the visitor",
    seconds=30,
    still=18.8,
    see=see,
    strokes=[
        *keyboard(),
        *screen(),
        *typed("$ clean data.csv", -1.16, 1.34, 0.0285, "cyan", 4, 14),
        *typed("1 error", -1.16, 0.5, 0.0285, "coral", 9, 11.4, 0.07),
        *typed("0 errors", -1.16, 0.5, 0.0285, "cyan", 11.6, 14, 0.05),
        Stroke(bar, "cyan", loaded, lambda time: (0.12 + 0.6 * smiling(time)) * loaded(time), 2.4),
        Stroke(progress, "blue", loaded, width=8, turns=("cyan", smiling)),
        Stroke(right_eye, "cyan", smiling, width=8, turns=("coral", winking)),
        *typed("hi, visitor!", -0.62, 0.22, 0.0215, "cyan", 16.2, 24, 0.1, 1.9),
    ],
)
