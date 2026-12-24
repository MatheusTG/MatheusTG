"""Prints what goes in the profile's README: python readme_block.py <address of the editor>"""

import sys

from pieces import SLOTS

ON_THE_RIGHT = 2

# the breaks are inside the tags because a space inside a link shows up underlined,
# and no line starts with ">" because Markdown would read it as a quote
# when the theme is fixed in GitHub, it replaces the rules with "prefers-color-scheme: dark", even
# their width, and computers get the images of the phone; without the space, it leaves them alone
# the first places go to the right, so that small pieces there share a row with the next ones
SLOT = """\
<a href="{address}/api/link?n={slot}"><picture><source
  media="(max-width: 600px) and (prefers-color-scheme:dark)"
  srcset="{image}&amp;theme=dark&amp;phone=1"><source
  media="(max-width: 600px)" srcset="{image}&amp;theme=light&amp;phone=1"><source
  media="(prefers-color-scheme: dark)" srcset="{image}&amp;theme=dark"><img
  src="{image}&amp;theme=light" alt="Piece {slot} of this README"{side}></picture></a>"""


def block(address):
    return "\n".join(
        SLOT.format(
            address=address, slot=slot, image=f"{address}/api/slot?n={slot}",
            side=' align="right"' if slot <= ON_THE_RIGHT else "",
        )
        for slot in range(1, SLOTS + 1)
    )


if __name__ == "__main__":
    print(block(sys.argv[1].rstrip("/")))
