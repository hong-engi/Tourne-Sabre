# Redraws xp-chip and xp-cluster as clean faceted gems (they read as ore before).
# Run from repo root: python3 frontend/art-source/memo-sprites/gems.py
from PIL import Image, ImageDraw

OUT = (13, 16, 28, 255)
C = {
    'hi': (253, 248, 218, 255), 'l1': (253, 221, 116, 255), 'l2': (252, 195, 53, 255),
    'm1': (250, 180, 35, 255), 'm2': (241, 156, 19, 255), 'd1': (227, 130, 7, 255),
    'd2': (206, 106, 3, 255), 'd3': (185, 84, 1, 255), 'd4': (148, 60, 2, 255),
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

def cluster():
    # classic brilliant profile, 38x43 inside the outline
    polys = [
        ('l2', [(9, 0), (12, 8), (0, 14)]),
        ('hi', [(9, 0), (28, 0), (25, 8), (12, 8)]),
        ('m2', [(28, 0), (25, 8), (37, 14)]),
        ('l1', [(12, 8), (18, 14), (0, 14)]),
        ('m1', [(12, 8), (25, 8), (18, 14)]),
        ('d1', [(25, 8), (37, 14), (18, 14)]),
        ('l1', [(0, 15), (9, 15), (18, 42)]),
        ('m1', [(9, 15), (18, 15), (18, 42)]),
        ('d2', [(18, 15), (28, 15), (18, 42)]),
        ('d3', [(28, 15), (37, 15), (18, 42)]),
    ]
    im = facets((38, 43), polys)
    px = im.load()
    d = ImageDraw.Draw(im)
    for a, b, k in (((0, 14), (37, 14), 'd2'), ((12, 8), (18, 14), 'd1'), ((25, 8), (18, 14), 'd2'),
                    ((9, 15), (18, 42), 'l1'), ((18, 15), (18, 42), 'd1'), ((28, 15), (18, 42), 'd4'),
                    ((9, 0), (12, 8), 'l1'), ((12, 8), (25, 8), 'l1')):
        d.line([a, b], fill=C[k])
    for p in ((12, 3), (13, 3), (11, 4), (12, 4), (3, 19), (4, 19), (5, 20), (3, 21)):
        px[p] = C['hi']
    return finish(im)

if __name__ == '__main__':
    d = 'frontend/src/assets/pixel/'
    for name, im in (('xp-chip', chip()), ('xp-cluster', cluster())):
        im.save(d + name + '.png')
        print(name, im.size)
