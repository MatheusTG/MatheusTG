"""The scenes of the banner. All use the same threads and dots, so one can turn into the next."""

import math
import random
from dataclasses import dataclass

THREADS, POINTS, DOTS = 18, 65, 27

LAYERS = [5, 7, 7, 5, 3]
NODES = [
    [(496 + layer * 86, 142 + (node - (size - 1) / 2) * 33) for node in range(size)]
    for layer, size in enumerate(LAYERS)
]
CLUSTERS = [(566, 178, 66, 52), (704, 92, 72, 48), (812, 196, 58, 54)]

_random = random.Random(11)
ROUTES = sorted(
    ([_random.randrange(size) for size in LAYERS] for _ in range(THREADS)),
    key=lambda route: sum(NODES[layer][node][1] for layer, node in enumerate(route)),
)
# only three are used, but drawing six keeps the shape of the chosen banner
NOISE = [[_random.gauss(0, 1) for _ in range(6)] for _ in range(THREADS)]


@dataclass(frozen=True)
class Frame:
    threads: list
    dots: list
    fill: float = 0  # opacity of the area below each thread, which hides the ones behind it


def bump(u, v, center_u, center_v, width):
    return math.exp(-((u - center_u) ** 2 + (v - center_v) ** 2) / width)


def surface(sway):
    def height(u, v):
        hills = (
            bump(u, v, 0.62, 0.42, 0.022)
            + 0.52 * bump(u, v, 0.28, 0.62, 0.02)
            + 0.34 * bump(u, v, 0.8, 0.85, 0.014)
            - 0.16 * bump(u, v, 0.42, 0.25, 0.02)
        )
        return 0.8 * hills + 0.285 * bump(u, v, 0.52, 0.5, 0.05) if sway else hills

    def project(u, v):
        x = 672 + (u - 0.5) * 330 - (v - 0.5) * 190
        y = 186 + (u - 0.5) * 62 + (v - 0.5) * 138 - 142 * height(u, v)
        return x, y

    threads = [
        [project(i / (POINTS - 1), thread / (THREADS - 1)) for i in range(POINTS)]
        for thread in range(THREADS)
    ]
    dots = [project((i % 9 + 0.5) / 9, (i // 9 * 6 + 3) / (THREADS - 1)) for i in range(DOTS)]
    return Frame(threads, dots, fill=0.92)


def forecast(sway):
    start, now, end = 440, 690, 880
    spread, pace = (1.15, 1.1) if sway else (0.85, 1)

    def trend(x):
        x -= start
        return 196 - x * 0.22 - 17 * math.sin(x / 19) - 7 * math.sin(x / 7.3)

    def guess(thread, x):
        ahead = max(0, x - now)
        side = (2 * thread / (THREADS - 1) - 1) * spread
        wiggle = sum(
            size * math.sin(ahead / (17 + 9 * i) * pace)
            for i, size in enumerate(NOISE[thread][:3])
        )
        return trend(x) + side * 4.6 * math.sqrt(ahead) + wiggle * min(1, ahead / 60) * 2.4

    xs = [start + (end - start) * i / (POINTS - 1) for i in range(POINTS)]
    threads = [[(x, guess(thread, x)) for x in xs] for thread in range(THREADS)]
    seen = [start + 6 + 244 * i / (DOTS - 1) for i in range(DOTS)]
    return Frame(threads, [(x, trend(x)) for x in seen])


def network(sway):
    def reroute(thread, route):
        moved = [
            min(size - 1, node + 1) if (thread + i) % 3 == 0 else node
            for i, (node, size) in enumerate(zip(route[1:], LAYERS[1:], strict=True))
        ]
        return route[:1] + moved

    def follow(route):
        for i in range(POINTS):
            position = i / (POINTS - 1) * (len(LAYERS) - 1)
            layer = min(len(LAYERS) - 2, int(position))
            step = position - layer
            x1, y1 = NODES[layer][route[layer]]
            x2, y2 = NODES[layer + 1][route[layer + 1]]
            yield x1 + (x2 - x1) * step, y1 + (y2 - y1) * step * step * (3 - 2 * step)

    routes = [reroute(i, route) for i, route in enumerate(ROUTES)] if sway else ROUTES
    dots = [node for layer in NODES for node in layer]
    return Frame([list(follow(route)) for route in routes], dots)


def clusters(sway):
    def ring(thread):
        cluster, level = divmod(thread, 6)
        x, y, width, height = CLUSTERS[cluster]
        size = (level + 1) / 6 * (1.08 if sway else 1)
        for i in range(POINTS):
            turn = 2 * math.pi * i / (POINTS - 1)
            bulge = 1 + 0.05 * math.sin(3 * turn + cluster + sway)
            yield (
                x - width * size * math.cos(turn) * bulge,
                y - height * size * math.sin(turn),
            )

    def member(dot):
        cluster, i = divmod(dot, 9)
        x, y, width, height = CLUSTERS[cluster]
        distance = math.sqrt(i / 9) * (0.86 if sway else 0.95)
        angle = i * 2.4 + cluster + sway * 0.25
        return x + width * distance * math.cos(angle), y + height * distance * math.sin(angle)

    return Frame([list(ring(i)) for i in range(THREADS)], [member(i) for i in range(DOTS)])


def distributions(sway):
    floor = 228

    def curve(thread):
        mean = 540 + thread * 13.5 + (8 if sway else -4)
        deviation = 30 + 16 * abs(math.sin(thread * 1.3 + sway * 0.6))
        height = 5600 / deviation * (0.72 + 0.28 * math.sin(thread * 0.7 + 1))
        for i in range(POINTS):
            x = 452 + 428 * i / (POINTS - 1)
            yield x, floor - height * math.exp(-(((x - mean) / deviation) ** 2) / 2)

    sample = random.Random(9)
    dots = sorted((min(868, max(470, sample.gauss(655, 78))), floor) for _ in range(DOTS))
    return Frame([list(curve(i)) for i in range(THREADS)], dots)


SCENES = [surface, forecast, network, clusters, distributions]
