# Draws decoy.png (rag doll), skeleton-core.png (bone pile) and gatekeeper-core.png.
# Run from repo root: python3 frontend/art-source/memo-sprites/sprites.py
from PIL import Image, ImageDraw

OUT = '#101823'

def rgba(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)

def outline(im):
    w, h = im.size
    big = Image.new('RGBA', (w + 2, h + 2), (0, 0, 0, 0))
    big.paste(im, (1, 1))
    src = big.copy().load()
    px = big.load()
    for y in range(big.height):
        for x in range(big.width):
            if src[x, y][3] == 0 and any(
                0 <= x + dx < big.width and 0 <= y + dy < big.height and src[x + dx, y + dy][3]
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = rgba(OUT)
    return big

def canvas(w, h):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)

def ell(d, cx, cy, rx, ry, fill):
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=rgba(fill))

def bone(d, a, b, w, fill, edge):
    d.line([a, b], fill=rgba(edge), width=w + 1)
    d.line([a, b], fill=rgba(fill), width=w)
    for p in (a, b):
        ell(d, p[0], p[1], w / 2 + 1, w / 2 + 1, fill)

def doll():
    im, d = canvas(34, 46)
    burlap, shade, light = '#e2ceb1', '#b39e83', '#f6e8d0'
    dress, dshade, stitch = '#7c4b3e', '#53372d', '#352c2c'
    for x in (-1, 1):
        d.polygon([(17 + x * 5, 4), (17 + x * 9, -1 + 2), (17 + x * 8, 6)], fill=rgba(dress))
    d.polygon([(17 - 9, 5), (17 - 12, 1), (17 - 6, 3)], fill=rgba(dshade))
    d.polygon([(17 + 9, 5), (17 + 12, 1), (17 + 6, 3)], fill=rgba(dshade))
    ell(d, 17, 11, 10, 9, burlap)
    d.pieslice([7, 2, 27, 20], 20, 160, fill=rgba(shade))
    ell(d, 17, 10, 10, 8, burlap)
    ell(d, 14, 6, 3, 2, light)
    for x in (12, 22):
        ell(d, x, 11, 2, 2, '#101823')
        d.point((x - 1, 10), fill=rgba('#f6e8d0'))
    for x in (13, 15, 17, 19, 21):
        d.point((x, 16 + (x % 4 == 1)), fill=rgba(stitch))
    d.point((11, 16), fill=rgba(stitch)); d.point((23, 16), fill=rgba(stitch))
    for x, y in ((6, 20), (27, 20)):
        d.polygon([(17, 20), (x, y + 6), (x, y + 12), (17, 29)], fill=rgba(shade)) if False else None
    d.rounded_rectangle([1, 22, 9, 28], 2, fill=rgba(burlap))
    d.rounded_rectangle([24, 22, 32, 28], 2, fill=rgba(burlap))
    d.rectangle([1, 26, 9, 28], fill=rgba(shade)); d.rectangle([24, 26, 32, 28], fill=rgba(shade))
    d.polygon([(9, 20), (25, 20), (29, 37), (5, 37)], fill=rgba(dress))
    d.polygon([(17, 20), (25, 20), (29, 37), (17, 37)], fill=rgba(dshade))
    d.rectangle([11, 29, 16, 34], fill=rgba(light)); d.rectangle([11, 29, 16, 29], fill=rgba(burlap))
    for x in (11, 13, 15):
        d.point((x, 29), fill=rgba(stitch)); d.point((x + 1, 34), fill=rgba(stitch))
    d.point((11, 31), fill=rgba(stitch)); d.point((16, 32), fill=rgba(stitch))
    for y in range(21, 37, 3):
        d.point((17, y), fill=rgba(stitch))
    d.rectangle([9, 38, 14, 44], fill=rgba(burlap)); d.rectangle([19, 38, 24, 44], fill=rgba(burlap))
    d.rectangle([9, 42, 14, 45], fill=rgba(dshade)); d.rectangle([19, 42, 24, 45], fill=rgba(dshade))
    d.line([(21, 22), (25, 26)], fill=rgba('#c0c8d0'))
    d.point((20, 21), fill=rgba('#d8453a')); d.point((21, 21), fill=rgba('#d8453a'))
    return outline(im)

def skeleton_core():
    im, d = canvas(46, 42)
    b, bs, bd, red = '#e5c69f', '#a58162', '#6e5146', '#673036'
    ell(d, 23, 36, 21, 5, '#392029')
    ell(d, 23, 35, 18, 3, bd)
    for a, c in (((3, 39), (22, 29)), ((43, 39), (24, 29)), ((6, 33), (40, 38)), ((8, 40), (38, 31))):
        bone(d, a, c, 2, b, bd)
    for k, y in enumerate((23, 27, 31)):
        w = 13 - k * 2
        d.arc([23 - w, y - 6, 23 + w, y + 4], 195, 345, fill=rgba(bd), width=3)
        d.arc([23 - w, y - 6, 23 + w, y + 3], 195, 345, fill=rgba(b), width=1)
    ell(d, 23, 28, 5, 4, red)
    ell(d, 23, 28, 4, 3, '#ffcf5a')
    ell(d, 22, 27, 2, 1, '#fff2b0')
    ell(d, 23, 12, 9, 8, bs)
    ell(d, 23, 11, 9, 8, b)
    d.rectangle([18, 17, 28, 21], fill=rgba(b))
    d.rectangle([18, 21, 28, 21], fill=rgba(bs))
    for x in (19, 21, 23, 25, 27):
        d.point((x, 20), fill=rgba(OUT))
    for x in (17, 24):
        d.rectangle([x, 9, x + 4, 13], fill=rgba(OUT))
    d.point((22, 15), fill=rgba(OUT)); d.point((23, 15), fill=rgba(OUT))
    d.point((18, 5), fill=rgba('#f6e8d0')); d.point((19, 4), fill=rgba('#f6e8d0')); d.point((20, 4), fill=rgba('#f6e8d0'))
    return outline(im)

def gatekeeper_core():
    im, d = canvas(34, 40)
    P = {'o': '#1d2638', 'd': '#30384a', 'm': '#516a91', 'l': '#7f9ac4', 'h': '#a9c9f1', 'w': '#e8f4ff',
         'g': '#ffdcab', 'a': '#e0c070', 'r': '#8d3644'}
    def poly(k, pts): d.polygon(pts, fill=rgba(P[k]))
    poly('m', [(16, 0), (31, 9), (28, 28), (16, 39), (4, 29), (1, 9)])
    poly('l', [(16, 0), (1, 9), (4, 29), (16, 20)])
    poly('h', [(16, 0), (16, 20), (1, 9)])
    poly('d', [(16, 20), (28, 28), (16, 39)])
    poly('d', [(16, 0), (31, 9), (16, 20)]) if False else None
    poly('m', [(16, 20), (31, 9), (28, 28)])
    poly('l', [(16, 20), (4, 29), (16, 39)])
    d.line([(16, 0), (16, 20)], fill=rgba(P['d']))
    d.line([(1, 9), (16, 20), (31, 9)], fill=rgba(P['d']))
    d.line([(16, 20), (4, 29)], fill=rgba(P['o'])); d.line([(16, 20), (28, 28)], fill=rgba(P['o']))
    poly('r', [(16, 11), (22, 20), (16, 29), (10, 20)])
    poly('a', [(16, 13), (21, 20), (16, 27), (11, 20)])
    poly('g', [(16, 15), (19, 20), (16, 25), (13, 20)])
    d.point((15, 18), fill=rgba(P['w'])); d.point((16, 17), fill=rgba(P['w']))
    d.line([(9, 4), (4, 9)], fill=rgba(P['w']))
    d.point((7, 14), fill=rgba(P['h'])); d.point((6, 16), fill=rgba(P['h']))
    return outline(im)

if __name__ == '__main__':
    out = 'frontend/src/assets/pixel/'
    for name, im in (('decoy', doll()), ('skeleton-core', skeleton_core()), ('gatekeeper-core', gatekeeper_core())):
        im.save(out + name + '.png')
        print(name, im.size)
