# 균열 개체 icon (32x32): a tilted cyan portal ring with a dark core and a
# bright jagged tear through it, outlined in #0b1220 so it reads at 16-32px.
# Run from the repo root: python3 frontend/art-source/variant-icons/rift_icon.py
import math
from PIL import Image

OUT = 'frontend/src/assets/pixel/variants/329-variant-icon-rift.png'
S = 32
OUTLINE = (11, 18, 32, 255)
RIM_DARK = (8, 120, 150, 255)
RIM = (8, 232, 240, 255)
RIM_LIGHT = (200, 255, 255, 255)
CORE = (22, 30, 70, 255)
CORE_GLOW = (70, 60, 150, 255)
TEAR = (255, 120, 240, 255)
TEAR_HOT = (255, 235, 255, 255)

img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
px = img.load()
cx, cy, tilt = 15.5, 15.5, math.radians(-30)

def local(x, y):
    dx, dy = x + .5 - cx, y + .5 - cy
    return dx * math.cos(tilt) + dy * math.sin(tilt), -dx * math.sin(tilt) + dy * math.cos(tilt)

for y in range(S):
    for x in range(S):
        u, v = local(x, y)
        d = math.hypot(u / 9.5, v / 13)
        if d <= .62:
            px[x, y] = CORE_GLOW if d > .48 else CORE
        elif d <= 1.0:
            # Lit from the top left: bright rim there, dark rim bottom right.
            light = (-u - v) / 16
            px[x, y] = RIM_LIGHT if light > .55 and d > .8 else RIM if light > -.35 else RIM_DARK

# Jagged tear down the portal's long axis.
tear = [(0, -11), (2, -7), (-1, -3), (2, 1), (-1, 5), (1, 9), (0, 11)]
def plot(u, v, colour):
    x = cx + u * math.cos(tilt) - v * math.sin(tilt)
    y = cy + u * math.sin(tilt) + v * math.cos(tilt)
    xi, yi = int(math.floor(x)), int(math.floor(y))
    if 0 <= xi < S and 0 <= yi < S:
        px[xi, yi] = colour
for (u0, v0), (u1, v1) in zip(tear, tear[1:]):
    steps = int(max(abs(u1 - u0), abs(v1 - v0)) * 3) + 1
    for i in range(steps + 1):
        t = i / steps
        u, v = u0 + (u1 - u0) * t, v0 + (v1 - v0) * t
        plot(u, v, TEAR)
        if abs(v) < 6:
            plot(u + .6, v, TEAR_HOT)

# 1px outline around every opaque pixel.
opaque = {(x, y) for y in range(S) for x in range(S) if px[x, y][3]}
for x, y in list(opaque):
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < S and 0 <= ny < S and (nx, ny) not in opaque:
            px[nx, ny] = OUTLINE

img.quantize(colors=16, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(OUT, optimize=True)
print('wrote', OUT)
