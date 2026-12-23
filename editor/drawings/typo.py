"""A database opens into the word D4TA, and a magnifier notices the 4 and turns it into an A."""

import math

from drawings.story import (
    TURN,
    Caption,
    Story,
    Stroke,
    always,
    arc,
    between,
    camera,
    during,
    ease,
    evenly,
    follow,
    magnifier,
    morph,
)

OUTER, INNER = 37, 17  # points in the outline of a letter and in its hole
SIZE = 0.8
CENTERS = [-1.31 + i * 0.89 for i in range(4)]
WRONG = 1  # the letter to fix


def half_disk(radius, radius_y, steps):
    return arc(0.45, 0.7, radius, math.pi / 2, -math.pi / 2, steps, radius_y)


# each letter is its outline, its hole and the corners that join the front to the back
LETTER_D = (
    [(0, 0), (0, 1.4), *half_disk(0.55, 0.7, 14), (0, 0)],
    [(0.25, 0.24), (0.25, 1.16), *half_disk(0.29, 0.46, 10), (0.25, 0.24)],
    [(0, 0), (0, 1.4), (0.98, 0.55), (0.98, 0.85)],
)
DIGIT_4 = (
    [
        (0.48, 1.4), (0.82, 1.4), (0.82, 0.56), (1, 0.56), (1, 0.32), (0.82, 0.32), (0.82, 0),
        (0.56, 0), (0.56, 0.32), (0, 0.32), (0, 0.56), (0.48, 1.4),
    ],
    [(0.56, 1.1), (0.56, 0.56), (0.27, 0.56), (0.56, 1.1)],
    [(0.56, 0), (0.48, 1.4), (1, 0.32), (0, 0.32)],
)
LETTER_T = (
    [
        (0.37, 0), (0.37, 1.16), (0, 1.16), (0, 1.4), (1, 1.4), (1, 1.16), (0.63, 1.16),
        (0.63, 0), (0.37, 0),
    ],
    [(0.37, 0.5)] * 4,  # no hole: a point on the outline
    [(0.37, 0), (0, 1.4), (1, 1.4), (0.63, 0)],
)
LETTER_A = (
    [
        (0.36, 1.4), (0.64, 1.4), (1, 0), (0.74, 0), (0.665, 0.32), (0.335, 0.32), (0.26, 0),
        (0, 0), (0.36, 1.4),
    ],
    [(0.5, 0.98), (0.61, 0.56), (0.39, 0.56), (0.5, 0.98)],
    [(0, 0), (0.36, 1.4), (1, 0), (0.64, 1.4)],
)
WORD = [LETTER_D, DIGIT_4, LETTER_T, LETTER_A]

# it passes by the 4, stops at the D and goes back
LENS = [
    (0, 6.8, (3.4, 0.5, 0.75)),
    (8.4, 8.6, (1.36, 0.02, 0.75)),
    (9.6, 9.7, (0.47, 0.02, 0.75)),
    (11.2, 11.7, (-1.31, 0.02, 0.75)),
    (12.5, 17.3, (-0.42, 0.02, 0.75)),
    (19.2, 30, (3.4, 0.5, 0.75)),
]


def see(time):
    reading = during(time, 5, 20, 2)
    yaw = 0.42 * math.sin(TURN * time / 30 + 0.5) * (1 - 0.55 * reading)
    return camera(yaw, 0.16 + 0.16 * (1 - during(time, 3.4, 26.4, 2.4)), 92, 680, 116)


def opened(time, i):
    """0 while the letter is a disk of the database."""
    return ease(time, 2.4 + 0.22 * i, 5.4 + 0.22 * i) * (
        1 - ease(time, 24.6 + 0.2 * i, 27.8 + 0.2 * i)
    )


def fixed(time):
    """Back in the database, the value is wrong again, for the story to start over."""
    return ease(time, 15, 16.5) * (1 - ease(time, 28.2, 29.6))


def in_word(time, i, line, z):
    """It grows below the magnifier, the 4 shakes, and all the letters jump in the end."""
    distance = follow(LENS, time)[0] - CENTERS[i]
    size = SIZE * (1 + 0.13 * math.exp(-((distance / 0.42) ** 2)) * during(time, 7.2, 19))
    angle, jump = 0, 0.24 * hop(time, 19.4 + 0.22 * i, 0.9)
    if i == WRONG:
        angle = 0.13 * math.sin((time - 13) * 9) * during(time, 13, 15.2)
        jump += 0.1 * hop(time, 15, 1.5)
    cos, sin = math.cos(angle), math.sin(angle)
    points = [((x - 0.5) * size, (y - 0.7) * size) for x, y in line]
    return [(CENTERS[i] + x * cos - y * sin, y * cos + x * sin + jump, z) for x, y in points]


def hop(time, start, seconds):
    return math.sin(math.pi * max(0, min(1, (time - start) / seconds)))


def circle(y, radius, count):
    angles = [TURN * i / (count - 1) for i in range(count)]
    return [(radius * math.sin(a), y, radius * math.cos(a)) for a in angles]


def letter(i):
    top, bottom = 0.82 - 0.48 * i, 0.5 - 0.48 * i  # of its disk in the database
    outline, hole, corners = WORD[i]
    outline, hole = evenly(outline, OUTER), evenly(hole, INNER)
    right_outline, right_hole = evenly(LETTER_A[0], OUTER), evenly(LETTER_A[1], INNER)

    def face(y, z):
        def lines(time):
            shape = outline, hole
            if i == WRONG:
                shape = (
                    morph(outline, right_outline, fixed(time)),
                    morph(hole, right_hole, fixed(time)),
                )
            disk = circle(y, 0.84, OUTER), circle(y, 0.3, INNER)
            return [
                morph(ring, in_word(time, i, line, z), opened(time, i))
                for ring, line in zip(disk, shape, strict=True)
            ]

        return lines

    def edge(j):
        angle = TURN / 8 + j * TURN / 4

        def lines(time):
            corner = corners[j]
            if i == WRONG:
                corner = between(corner, LETTER_A[2][j], fixed(time))
            return [[
                between(
                    (0.84 * math.sin(angle), y, 0.84 * math.cos(angle)),
                    in_word(time, i, [corner], z)[0],
                    opened(time, i),
                )
                for y, z in ((bottom, -0.15), (top, 0.15))
            ]]

        return lines

    color = "coral" if i == WRONG else i / 3.4
    turns = ("cyan", fixed) if i == WRONG else None
    return [
        Stroke(face(bottom, -0.15), color, always(0.45), always(0.04), 1.8, turns),
        *(Stroke(edge(j), color, always(0.6), width=1.8, turns=turns) for j in range(4)),
        Stroke(face(top, 0.15), color, fill=always(0.18), width=2.5, turns=turns),
    ]


STORY = Story(
    "a magnifier finds the wrong letter in D4TA and fixes it",
    seconds=30,
    still=21.5,
    see=see,
    strokes=[
        *(stroke for i in range(len(WORD)) for stroke in letter(i)),
        *magnifier(lambda time: follow(LENS, time), lambda time: during(time, 7, 19, 0.7), 0.6),
    ],
    captions=[
        Caption(590, 222, "hmm, a 4?", "coral", lambda time: during(time, 12.7, 15.3)),
        Caption(680, 222, "much better.", "cyan", lambda time: during(time, 16.4, 23.6)),
    ],
)
