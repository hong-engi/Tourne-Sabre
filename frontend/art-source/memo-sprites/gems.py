# Redraws the XP chip as a clean faceted gem.
# Run from repo root: python3 frontend/art-source/memo-sprites/gems.py
from PIL import Image, ImageDraw

OUT = (13, 16, 28, 255)
C = {
    'hi': (253, 248, 218, 255), 'l1': (253, 221, 116, 255),
    'm1': (250, 180, 35, 255), 'm2': (241, 156, 19, 255), 'd1': (227, 130, 7, 255),
    'd3': (185, 84, 1, 255),
}

def finish(im):
    w, h = im.size
    big = Image.new('RGBA', (w + 2, h + 2), (0, 0, 0, 0))
    big.paste(im, (1, 1))
    px = big.load()
    src = big.copy().load()
    for y in range(big.height):
        for x in range(big.width):
            if src[x, y][3] == 0 and any(
                0 <= x + dx < big.width and 0 <= y + dy < big.height and src[x + dx, y + dy][3]
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = OUT
    return big

def facets(size, polys):
    im = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for key, pts in polys:
        d.polygon(pts, fill=C[key])
    return im

def chip():
    # kite cut, 11x20 inside the outline
    polys = [
        ('m2', [(5, 0), (10, 6), (0, 6)]),
        ('l1', [(5, 0), (5, 6), (0, 6)]),
        ('m1', [(0, 7), (5, 7), (5, 19)]),
        ('d1', [(5, 7), (10, 7), (5, 19)]),
        ('d3', [(5, 12), (10, 7), (5, 19)]),
    ]
    im = facets((11, 20), polys)
    px = im.load()
    for p in ((2, 5), (3, 4), (2, 8), (2, 9)):
        px[p] = C['hi']
    return finish(im)

if __name__ == '__main__':
    sprite = chip()
    sprite.save('frontend/src/assets/pixel/xp-chip.png')
    print('xp-chip', sprite.size)
