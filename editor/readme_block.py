"""Prints what goes in the profile's README: python readme_block.py <address of the editor>"""

import sys

from pieces import SLOTS

# the breaks are inside the tags because a space inside a link shows up underlined,
# and no line starts with ">" because Markdown would read it as a quote
SLOT = """\
<a href="{address}/api/link?n={slot}"><picture><source
  media="(max-width: 600px) and (prefers-color-scheme: dark)"
  srcset="{image}&amp;theme=dark&amp;phone=1"><source
  media="(max-width: 600px)" srcset="{image}&amp;theme=light&amp;phone=1"><source
  media="(prefers-color-scheme: dark)" srcset="{image}&amp;theme=dark"><img
  src="{image}&amp;theme=light" alt="Piece {slot} of this README"></picture></a>"""


def block(address):
    return "\n".join(
        SLOT.format(address=address, slot=slot, image=f"{address}/api/slot?n={slot}")
        for slot in range(1, SLOTS + 1)
    )


if __name__ == "__main__":
    print(block(sys.argv[1].rstrip("/")))
