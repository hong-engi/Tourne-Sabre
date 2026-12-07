"""Draw Slam's static range markers and fixed-size fissure frames."""
from math import hypot
from pathlib import Path

from PIL import Image, ImageDraw

SIZE = 128
CRACK_FRAMES = 10
COLORS = (
    (0, 0, 0),
    (230, 200, 127),  # flash
    (148, 94, 46),    # shadow beneath the cracks
    (204, 150, 77),   # cracks and loose fragments
    (245, 220, 150),  # hit boundary
    (255, 241, 192),  # tips of freshly opened cracks
)

# Leave the center open for the knight and keep the crack tips inside the rim.
FISSURES = (
    [(61, 54), (57, 42), (60, 32), (53, 24), (52, 13), (45, 6)],
    [(70, 52), (75, 39), (86, 34), (88, 25), (104, 16)],
    [(75, 61), (84, 59), (92, 64), (105, 57), (119, 57), (124, 53)],
    [(74, 70), (88, 72), (93, 83), (104, 84), (112, 95), (120, 97)],
    [(65, 75), (70, 86), (67, 98), (75, 108), (74, 119), (80, 124)],
    [(56, 73), (52, 85), (41, 91), (39, 106), (26, 110)],
    [(52, 64), (38, 68), (30, 64), (19, 71), (6, 69), (3, 73)],
    [(54, 57), (45, 53), (40, 42), (28, 41), (23, 31), (13, 28)],
)
FORKS = (
    [(60, 32), (68, 26), (69, 21)], [(86, 34), (96, 37), (101, 33)],
    [(105, 57), (108, 48), (115, 44)], [(93, 83), (89, 93), (95, 99)],
    [(67, 98), (61, 105), (65, 114)], [(41, 91), (34, 90), (28, 95)],
    [(19, 71), (16, 80), (10, 83)], [(28, 41), (30, 33), (25, 26)],
)
GLINTS = ((49, 14), (98, 21), (113, 54), (108, 91), (75, 114), (31, 105), (10, 66), (18, 27))

sheet = Image.new('P', (SIZE * (2 + CRACK_FRAMES), SIZE))
sheet.putpalette([channel for color in COLORS for channel in color])
ink = ImageDraw.Draw(sheet)
ink.ellipse((0, 0, 127, 127), fill=1)
ink.ellipse((128, 0, 255, 127), outline=4)

cracks = Image.new('P', (SIZE, SIZE))
ink = ImageDraw.Draw(cracks)
for path in FISSURES:
    ink.line(path[1:-1], fill=2, width=3)
    ink.line(path, fill=3)
for path in FORKS:
    ink.line(path, fill=3)
for x, y in GLINTS:
    ink.line((x, y, x + 1, y), fill=4)

# Reveal the artwork in place. A narrow bright tip marks the advancing split.
center = (SIZE - 1) / 2
crack_pixels = [
    (x, y, color, hypot(x - center, y - center))
    for y in range(SIZE)
    for x in range(SIZE)
    if (color := cracks.getpixel((x, y)))
]
for frame in range(CRACK_FRAMES - 1):
    reach = 16 + 5.5 * frame
    for x, y, color, distance in crack_pixels:
        if distance <= reach:
            fresh = color >= 3 and reach - distance < 5.5
            sheet.putpixel((SIZE * (frame + 2) + x, y), 5 if fresh else color)
sheet.paste(cracks, (SIZE * (CRACK_FRAMES + 1), 0))

output = Path(__file__).resolve().parents[2] / 'src/assets/pixel/effects/ground-slam.png'
sheet.save(output, transparency=0, optimize=True)
with Image.open(output) as exported:
    assert exported.size == sheet.size and exported.tobytes() == sheet.tobytes()
    assert set(exported.convert('RGBA').getchannel('A').getdata()) == {0, 255}
