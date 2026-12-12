"""Generate a clean 64x64 pixel-art slam skill icon with minimal dirt debris.

Matches the original downward greatsword silhouette and the game's default
ice-blue/white slam effect palette while removing the excessive floating
rock/dirt chunks and heavy mound from the previous 128x128 icon.
"""
from pathlib import Path
from PIL import Image, ImageDraw

SIZE = 64

# 15 opaque colors + index 0 transparent = 16 palette entries (binary alpha).
PALETTE = {
    'T': (0, 0, 0, 0),            # 0 transparent
    'K': (11, 18, 32, 255),       # 1 #0b1220 outline ink
    'D': (49, 55, 67, 255),       # 2 #313743 dark slate (grip / crater shadow)
    'G': (88, 96, 108, 255),      # 3 #58606c mid slate (crack edge / stone chip)
    'U': (92, 82, 72, 255),       # 4 #5c5248 dark bronze (guard shadow / grip wrap)
    'Z': (142, 134, 120, 255),    # 5 #8e8678 bronze midtone (guard / pommel)
    'L': (184, 176, 160, 255),    # 6 #b8b0a0 bronze highlight
    'M': (112, 130, 148, 255),    # 7 #708294 blade shadow steel
    'S': (180, 198, 198, 255),    # 8 #b4c6c6 blade mid steel
    'H': (225, 244, 255, 255),    # 9 #e1f4ff blade highlight / shockwave bright
    'B': (72, 124, 165, 255),     # 10 #487ca5 deep blue shockwave (slam edge)
    'C': (118, 176, 218, 255),    # 11 #76b0da mid cyan shockwave
    'A': (168, 222, 242, 255),    # 12 #a8def2 light cyan shockwave
    'W': (254, 254, 255, 255),    # 13 #fefeff crisp white core / flash
    'R': (34, 42, 58, 255),       # 14 #222a3a deep crater interior (non-ink)
}

img = Image.new('RGBA', (SIZE, SIZE), PALETTE['T'])
px = img.load()


def put(x, y, c):
    if 0 <= x < SIZE and 0 <= y < SIZE:
        px[x, y] = PALETTE[c]


def rect(x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            put(x, y, c)


def poly(pts, c):
    overlay = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(overlay).polygon(pts, fill=PALETTE[c])
    img.alpha_composite(overlay)


def line(pts, c, width=1):
    overlay = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(overlay).line(pts, fill=PALETTE[c], width=width)
    img.alpha_composite(overlay)


def mirror_poly(pts, c):
    poly(pts, c)
    poly([(SIZE - 1 - x, y) for x, y in pts], c)


def mirror_line(pts, c, width=1):
    line(pts, c, width=width)
    line([(SIZE - 1 - x, y) for x, y in pts], c, width=width)


# 1) Ground shockwave & radial burst spikes (behind the sword)
# Outer deep-blue shockwave spikes (slightly lively asymmetry, strong upward fan)
poly([(27, 48), (5, 25), (17, 40), (3, 38), (18, 46), (8, 49), (25, 51)], 'B')
poly([(26, 46), (16, 28), (24, 41)], 'B')
poly([(36, 48), (57, 23), (46, 39), (60, 36), (45, 45), (55, 49), (38, 51)], 'B')
poly([(37, 46), (46, 29), (39, 41)], 'B')

# Mid cyan inner spikes
poly([(27, 49), (10, 31), (19, 43), (8, 40), (20, 47), (13, 50), (26, 51)], 'C')
poly([(27, 47), (19, 33), (25, 43)], 'C')
poly([(36, 49), (53, 30), (44, 42), (55, 39), (43, 46), (50, 50), (37, 51)], 'C')
poly([(36, 47), (44, 34), (38, 43)], 'C')

# Bright ice-blue inner energy
poly([(28, 49), (15, 36), (22, 45), (14, 43), (24, 48), (19, 50), (27, 51)], 'A')
poly([(35, 49), (48, 35), (41, 44), (49, 42), (39, 48), (44, 50), (36, 51)], 'A')

# Crisp white flash core hugging the impact point
poly([(28, 50), (21, 44), (25, 48), (20, 48), (27, 51)], 'W')
poly([(35, 50), (42, 43), (38, 48), (43, 48), (36, 51)], 'W')
mirror_poly([(28, 48), (24, 42), (27, 47)], 'H')

# Curved horizontal shockwave sweep at ground contact
poly([(25, 50), (12, 51), (19, 53), (27, 53)], 'B')
poly([(38, 50), (51, 51), (44, 53), (36, 53)], 'B')
poly([(25, 51), (15, 51), (21, 52), (27, 52)], 'A')
poly([(38, 51), (48, 51), (42, 52), (36, 52)], 'A')

# 2) Clean ground fissure base (slim crater + sharp cracks, minimal dirt)
# Shallow crater shadow band
poly([(13, 52), (50, 52), (46, 55), (36, 56), (27, 56), (17, 55)], 'R')
poly([(17, 52), (46, 52), (43, 54), (35, 55), (28, 55), (20, 54)], 'D')

# Crisp radiating ground fissure lines (compact so 32px outline stays clean)
mirror_line([(27, 53), (18, 53), (12, 54)], 'D')
mirror_line([(26, 54), (20, 56), (16, 57)], 'D')
mirror_line([(29, 55), (25, 58)], 'D')
mirror_line([(27, 53), (21, 53)], 'G')
mirror_line([(25, 54), (21, 55)], 'G')

# Only 2 tiny subtle stone chips nestled at the crater rim (no flying dirt cloud!)
# Left chip
rect(17, 50, 19, 51, 'G')
put(18, 50, 'Z')
put(17, 51, 'D')
# Right chip
rect(44, 50, 46, 51, 'G')
put(45, 50, 'Z')
put(46, 51, 'D')

# 3) Heavy downward greatsword centered at x = 31.5 (pixels 27..36)
# Flared pommel (y=4..9)
poly([(28, 4), (35, 4), (36, 6), (34, 8), (29, 8), (27, 6)], 'Z')
rect(28, 4, 32, 5, 'L')
put(27, 5, 'L')
put(28, 6, 'Z')
rect(33, 5, 35, 7, 'U')
rect(29, 7, 34, 8, 'U')
put(29, 4, 'L')

# Grip (y=8..18)
rect(29, 8, 34, 18, 'D')
for y in (9, 12, 15):
    rect(29, y, 34, y, 'U')
    put(30, y, 'Z')
    put(31, y, 'Z')
    put(33, y + 1, 'R')

# Crossguard (y=18..26) — winged medieval guard with downward V-point
poly([
    (22, 19), (26, 20), (30, 18), (33, 18), (37, 20), (41, 19),
    (41, 23), (38, 24), (35, 24), (32, 27), (31, 27), (28, 24), (25, 24), (22, 23),
], 'Z')
# Upper bevel highlights
line([(22, 19), (26, 20), (30, 18), (33, 18)], 'L')
line([(34, 19), (37, 20), (40, 19)], 'L')
rect(24, 21, 29, 21, 'L')
# Underside & right-side shadows
line([(23, 23), (28, 24), (31, 26)], 'U')
line([(40, 23), (35, 24), (32, 26)], 'U')
rect(36, 22, 40, 23, 'U')
rect(22, 22, 24, 23, 'U')
# Subtle center emblem recess on guard
rect(31, 20, 32, 23, 'D')
put(31, 20, 'H')
put(32, 22, 'C')

# Blade (y=25..52) — solid beveled greatsword (bright left bevel, shaded right bevel)
rect(27, 25, 30, 52, 'S')
rect(27, 25, 28, 51, 'H')
rect(27, 26, 27, 47, 'W')
rect(31, 25, 36, 52, 'M')
rect(31, 26, 31, 49, 'S')
rect(35, 26, 36, 51, 'D')
# Clean diagonal specular glint across upper-left bevel
line([(27, 29), (30, 26)], 'W')
put(28, 30, 'W')
# Crisp guard shadow cast across top of blade
rect(28, 25, 35, 25, 'D')
put(27, 26, 'S')
put(28, 26, 'H')
# Subtle buried-tip impact glow wrapping lower blade (tapered, not boxy)
poly([(27, 48), (36, 48), (38, 51), (36, 52), (27, 52), (25, 51)], 'A')
poly([(28, 49), (35, 49), (37, 51), (34, 52), (29, 52), (26, 51)], 'H')
rect(29, 50, 34, 51, 'W')
put(31, 49, 'W')
put(32, 49, 'W')
# Delicate steel crack right above glow
put(32, 46, 'D')
put(31, 47, 'D')
put(33, 47, 'C')

# Re-stamp crisp arched impact rim at blade entry (y=50..52)
rect(27, 51, 36, 51, 'W')
rect(28, 52, 35, 52, 'H')
put(26, 51, 'H')
put(37, 51, 'H')
line([(26, 51), (20, 49)], 'W')
line([(37, 51), (43, 49)], 'W')
line([(26, 52), (21, 52)], 'A')
line([(37, 52), (42, 52)], 'A')
# Taper the outer bottom glow pixels into the crater shadow
put(26, 52, 'C')
put(37, 52, 'C')
put(25, 52, 'D')
put(38, 52, 'D')

# 4) Clean crisp 1px #0b1220 outline ONLY around the solid sword & ground base
sword_mask = [[False] * SIZE for _ in range(SIZE)]
for y in range(3, 54):
    for x in range(21, 43):
        c = px[x, y]
        if c[3] == 255 and c[:3] in {
            PALETTE['D'][:3], PALETTE['U'][:3], PALETTE['Z'][:3],
            PALETTE['L'][:3], PALETTE['M'][:3], PALETTE['S'][:3],
            PALETTE['R'][:3],
        }:
            if (y <= 18 and 26 <= x <= 37) or (17 <= y <= 27 and 21 <= x <= 42) or (25 <= y <= 49 and 27 <= x <= 36):
                sword_mask[y][x] = True

outline_pixels = []
for y in range(SIZE):
    for x in range(SIZE):
        if sword_mask[y][x]:
            continue
        if any(
            0 <= x + dx < SIZE and 0 <= y + dy < SIZE and sword_mask[y + dy][x + dx]
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
        ):
            cur = px[x, y]
            if y >= 47 and cur[:3] in {PALETTE['W'][:3], PALETTE['H'][:3], PALETTE['A'][:3]}:
                continue
            outline_pixels.append((x, y))
for x, y in outline_pixels:
    put(x, y, 'K')

# Crisp dark ink under the crater bottom edge
for y in range(52, 60):
    for x in range(11, 53):
        if px[x, y][:3] == PALETTE['D'][:3]:
            ny = y + 1
            if ny < SIZE and px[x, ny][3] == 0:
                put(x, ny, 'K')

# Verify palette & alpha invariants
opaque_colors = {px[x, y][:3] for y in range(SIZE) for x in range(SIZE) if px[x, y][3] > 0}
alphas = {px[x, y][3] for y in range(SIZE) for x in range(SIZE)}
assert alphas <= {0, 255}, f'Non-binary alpha: {alphas}'
assert len(opaque_colors) <= 16, f'Too many opaque colors: {len(opaque_colors)}'

# Convert to lossless palette PNG (index 0 = transparent)
palette_list = list(PALETTE.values())
rgb_to_idx = {c[:3]: i for i, c in enumerate(palette_list) if c[3] == 255}
indexed = Image.new('P', (SIZE, SIZE), 0)
indexed.putpalette([ch for c in palette_list for ch in c[:3]])
ipx = indexed.load()
for y in range(SIZE):
    for x in range(SIZE):
        c = px[x, y]
        ipx[x, y] = 0 if c[3] == 0 else rgb_to_idx[c[:3]]

out_path = Path(__file__).resolve().parents[2] / 'src/assets/pixel/skills/slam.png'
indexed.save(out_path, transparency=0, optimize=True)

# Round-trip verification
with Image.open(out_path) as check:
    assert check.size == (SIZE, SIZE)
    assert check.mode == 'P'
    assert check.convert('RGBA').tobytes() == img.tobytes()

print(f'Saved {out_path} ({out_path.stat().st_size} bytes), {len(opaque_colors)} opaque colors')
