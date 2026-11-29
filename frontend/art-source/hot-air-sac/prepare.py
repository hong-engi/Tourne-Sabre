"""ImageGen source -> Pixel Art Fixer -> 16-color hot-air sac (balloon-part.png).
Usage: python3 frontend/art-source/hot-air-sac/prepare.py /private/tmp/tourne-pixel-fixer-eval/python
"""
import io
import json
import sys
from collections import deque
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DEST = ROOT / 'frontend/src/assets/pixel/balloon-part.png'

if len(sys.argv) > 1:
    sys.path.insert(0, sys.argv[1])
    from pixelfixer.api import process

    raw_img = Image.open(HERE / 'raw.jpg').convert('RGBA')
    buf = io.BytesIO()
    raw_img.save(buf, format='PNG')
    res = process(buf.getvalue(), mode='full')
    fixer_img = Image.open(io.BytesIO(res.pop('png'))).convert('RGBA')
    fixer_img.save(HERE / 'fixer.png')
    (HERE / 'metadata.json').write_text(json.dumps(res, indent=2) + '\n')
else:
    fixer_img = Image.open(HERE / 'fixer.png').convert('RGBA')

# Floodfill exterior near-white background and crop.
w, h = fixer_img.size
px = fixer_img.load()
vis = set()
q = deque([(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)])
while q:
    x, y = q.popleft()
    if (x, y) in vis or not (0 <= x < w and 0 <= y < h):
        continue
    r, g, b, a = px[x, y]
    if r > 220 and g > 220 and b > 220:
        vis.add((x, y))
        px[x, y] = (0, 0, 0, 0)
        q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])

bbox = fixer_img.getchannel('A').getbbox()
cropped = fixer_img.crop(bbox)
cropped.save(HERE / 'fixer-cropped.png')

# Clean 12-color palette derived from Fixer output for 24x38 display grid.
PALETTE = {
    '.': (0, 0, 0, 0),
    'A': (0x0c, 0x0e, 0x20, 255),  # dark navy outline
    'D': (0x26, 0x21, 0x2e, 255),  # dark iron band
    'E': (0x66, 0x1c, 0x17, 255),  # stitched seam / deep shadow
    'G': (0x8c, 0x2a, 0x1d, 255),  # dark terracotta
    'H': (0x8d, 0x51, 0x34, 255),  # dark tan / rope / bronze
    'J': (0xa4, 0x51, 0x2d, 255),  # mid tan leather
    'L': (0xc8, 0x4c, 0x31, 255),  # terracotta red
    'N': (0xd0, 0x7e, 0x43, 255),  # warm tan highlight
    'O': (0xec, 0x8b, 0x4e, 255),  # burnt orange highlight
    'P': (0xfd, 0xc6, 0x83, 255),  # bright highlight / ember
}

# Localized 24x38 pixel cleanup: continuous 1px outline, unbroken panel seams,
# riveted iron band, glowing burner ring, and clean rope stem.
GRID = [
    '........AAAAAAAA........',
    '......AAJNDLLNJAAA......',
    '....AAJPPPELLENNNJAA....',
    '...AOOPPPPEOOEPNNNJGA...',
    '..AOOPPPPPEOOELNNNNJGA..',
    '.ALOOPPPPPEOOELNNNNJGGA.',
    '.ALOOPPPPPEOOELNNNNGGGA.',
    '.ALOOPPPPPELLLENNNNGGGA.',
    'ALLOOPPPPPELLLENNNNGGGGA',
    'ALLEEPPPPPELLLENNNNJGGGA',
    'ALLENNPPPEELLLEENNNJGGGA',
    'ALLENNNNNEELLEEENJJJGGGA',
    'AALENNNNNELLLLLEENJJJGAA',
    'ADDDDDDDDDDDDDDDDDDDDDDA',
    'ADHNDDHNDDHNDDHNDDHNDDDA',
    'AADDDDDDDDDDDDDDDDDDDDAA',
    '.ALLNNNNNNELLLEJJJJGGGA.',
    '.ALLJNNNNEELLEEJJJJGGGA.',
    '..GGJNNNNELLLLEJJJJGGA..',
    '..AGEJNNNELLLLEJJJEGGA..',
    '...AGEJJJELLLLEJJJEGA...',
    '....AEJJJEGGLGEJJJEA....',
    '.....AGJJEGGLGEJJEA.....',
    '......AEJEGGLGEJEA......',
    '.......AEEGGLGEEA.......',
    '.......AEJGGLGJEA.......',
    '........AEJGGJEA........',
    '........AAJGGJAA........',
    '........ADDDDDDA........',
    '.........AHPPHA.........',
    '.........AAOOAA.........',
    '.........AJNNJA.........',
    '..........AHHA..........',
    '..........AHHA..........',
    '...........AA...........',
    '...........AA...........',
    '...........AA...........',
    '...........AA...........',
]

assert len(GRID) == 38 and all(len(row) == 24 for row in GRID)
out = Image.new('RGBA', (24, 38))
out.putdata([PALETTE[ch] for row in GRID for ch in row])
out.save(DEST)
colors = {p[:3] for p in out.getdata() if p[3]}
assert len(colors) <= 16 and set(out.getchannel('A').getdata()) <= {0, 255}
print(f'Saved {DEST} ({out.size[0]}x{out.size[1]}, {len(colors)} visible colors)')
