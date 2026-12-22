import json
from pathlib import Path

STATS = json.loads((Path(__file__).parent.parent / "stats.json").read_text())
CONTRIBUTIONS = sum(sum(weeks) for weeks in STATS["weeks"].values())


def number(value):
    return f"{value:,}".replace(",", " ")
