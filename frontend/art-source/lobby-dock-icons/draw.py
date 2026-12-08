"""로비 성장 독 아이콘(16x16)을 좌표 격자로 그린다.

python3 frontend/art-source/lobby-dock-icons/draw.py [미리보기 경로]

표시 크기는 32px(2배)이다. 네 아이콘은 같은 외곽선색·명도대를 쓴다.
업적은 트로피(순위표에서 사용) 대신 훈장, 계약은 계약 화면의 육망성,
스킨은 현재 칼 스킨뿐이라 검으로 그린다.
"""
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '..', '..', 'src', 'assets', 'pixel', 'meta')

PALETTE = {
    '.': None,
    'K': (10, 18, 24),       # 공통 외곽선
    # 별자리
    'W': (240, 249, 255), 'C': (125, 211, 252), 'S': (56, 189, 248), 'd': (44, 104, 140),
    # 금색
    'Y': (250, 204, 21), 'H': (254, 240, 138), 'O': (202, 138, 4), 'U': (120, 82, 26),
    # 양피지
    'p': (245, 230, 200), 'q': (212, 188, 148), 'b': (124, 103, 72),
    # 붉은 봉인·깃털·리본
    'R': (239, 68, 68), 'r': (153, 27, 27), 'P': (252, 165, 165),
    # 강철
    'w': (226, 232, 240), 'L': (148, 163, 184), 'M': (100, 116, 139), 'D': (71, 85, 105),
    # 리본 흰 줄
    'n': (241, 245, 249),
}

ACHIEVEMENTS = """
....KKKKKKKK....
....KRRnnRRK....
....KRrnnRrK....
.....KRnnRK.....
.....KrnnrK.....
......KKKK......
.....KKYYKK.....
....KHYYYYOK....
...KHHYYYYYOK...
...KHYYOOYYOK...
...KYYOHHOYOK...
...KYYOHHOYOK...
...KYYYOOYYUK...
....KOYYYYUK....
.....KKKKKK.....
................
"""


def grid(text):
    rows = [r for r in text.strip('\n').split('\n')]
    assert len(rows) == 16 and all(len(r) == 16 for r in rows), [len(r) for r in rows]
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            c = PALETTE[ch]
            if c:
                img.putpixel((x, y), c + (255,))
    return img


def line(img, a, b, color):
    (x0, y0), (x1, y1) = a, b
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    while True:
        img.putpixel((x0, y0), color + (255,))
        if (x0, y0) == (x1, y1):
            return
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy


def outline(img):
    """빈 칸 중 그림에 닿은 8방향 이웃을 공통 외곽선으로 칠한다."""
    filled = {(x, y) for x in range(16) for y in range(16) if img.getpixel((x, y))[3]}
    for x, y in filled:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                nx, ny = x + dx, y + dy
                if 0 <= nx < 16 and 0 <= ny < 16 and (nx, ny) not in filled and not img.getpixel((nx, ny))[3]:
                    img.putpixel((nx, ny), PALETTE['K'] + (255,))
    return img


def hexagram():
    """계약 화면의 봉인을 닮은 육망성. 두 삼각형을 1px 금색 선으로 긋고 중심에 붉은 봉인."""
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    pts = set()
    for r in range(1, 11):
        h = round(0.6 * (r - 1) + 1e-9)
        pts.update({(7 - h, r), (7 + h, r)})
    for r in range(5, 15):
        h = round(0.6 * (14 - r) + 1e-9)
        pts.update({(7 - h, r), (7 + h, r)})
    pts.update({(x, 11) for x in range(1, 14)})
    pts.update({(x, 4) for x in range(1, 14)})
    for x, y in pts:
        ch = 'H' if y <= 4 else ('Y' if y <= 9 else 'O')
        img.putpixel((x, y), PALETTE[ch] + (255,))
    for x, y, ch in ((6, 7, 'r'), (7, 7, 'R'), (8, 7, 'r'), (6, 8, 'r'), (7, 8, 'R'), (8, 8, 'r')):
        img.putpixel((x, y), PALETTE[ch] + (255,))
    return outline(img)


def sword():
    """칼 스킨: 오른쪽 위로 뻗은 검과 꾸밈을 뜻하는 반짝임."""
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))

    def put(x, y, ch):
        img.putpixel((x, y), PALETTE[ch] + (255,))

    for t in range(8):
        put(5 + t, 10 - t, 'w')
        put(6 + t, 10 - t, 'L')
    put(13, 2, 'w')
    for x, y, ch in ((3, 9, 'O'), (4, 10, 'Y'), (5, 11, 'H'), (6, 12, 'Y'), (7, 13, 'O'),
                     (4, 12, 'b'), (3, 13, 'b'), (2, 14, 'Y')):
        put(x, y, ch)
    outline(img)
    for x, y, ch in ((3, 2, 'W'), (3, 1, 'C'), (3, 3, 'C'), (2, 2, 'C'), (4, 2, 'C')):
        put(x, y, ch)
    return img


def constellation():
    """별 네 개를 잇는 별자리. 선은 어둡게, 별은 외곽선으로 띄운다."""
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    big, east, south, west = (5, 6), (12, 3), (11, 11), (3, 13)
    for a, b in ((big, east), (big, south), (south, west)):
        line(img, a, b, PALETTE['d'])
    stars = set()

    def put(x, y, ch):
        img.putpixel((x, y), PALETTE[ch] + (255,))
        stars.add((x, y))

    # 큰 별: 흰 중심, 하늘색 팔, 끝은 진한 하늘색
    bx, by = big
    put(bx, by, 'W')
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        put(bx + dx, by + dy, 'C')
        put(bx + 2 * dx, by + 2 * dy, 'S')
    for (sx, sy), core, arm in ((east, 'H', 'Y'), (south, 'W', 'C'), (west, 'C', 'S')):
        put(sx, sy, core)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            put(sx + dx, sy + dy, arm)
    for x, y in list(stars):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < 16 and 0 <= ny < 16 and (nx, ny) not in stars and img.getpixel((nx, ny))[3] == 0:
                img.putpixel((nx, ny), PALETTE['K'] + (255,))
    return img


ICONS = {
    'dock-tree': constellation,
    'dock-contracts': hexagram,
    'dock-skins': sword,
    'dock-achievements': lambda: grid(ACHIEVEMENTS),
}


def main():
    images = {}
    for name, make in ICONS.items():
        img = make()
        images[name] = img
        img.save(os.path.join(OUT, name + '.png'))
    if len(sys.argv) > 1:
        bg = (21, 37, 46, 255)
        sheet = Image.new('RGBA', (4 * 150, 150 + 50), bg)
        for i, img in enumerate(images.values()):
            big = img.resize((128, 128), Image.NEAREST)
            sheet.paste(big, (i * 150 + 11, 4), big)
            small = img.resize((32, 32), Image.NEAREST)
            sheet.paste(small, (i * 150 + 59, 150), small)
        sheet.save(sys.argv[1])


if __name__ == '__main__':
    main()
