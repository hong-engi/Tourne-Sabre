"""로비 로고 윤곽을 따라 타오르는 불길 스프라이트(세로 3프레임)와 불씨 마스크를 만든다.

슈퍼하드: 난이도 버튼 윗변 불길 띠(pixel-ui.css의 61x15 SVG, 5줄씩 3프레임)를 그대로 읽어
  로고의 위쪽 가장자리마다 그 열을 세운다. 버튼과 같은 그림이 로고 윤곽을 따라 굽는다.
지옥: 1px 검붉은 테두리로 감싸고 네 방향 모두 불꽃이 핀다.
불씨 마스크: 위쪽 가장자리 바로 위 띠 영역만 보이게 해, 버튼과 같은 불씨 무늬가 불길에서 피어오르게 한다.
사용: python3 tools/title-logo-fire.py
"""
import random
import re
from PIL import Image

PAD = 16
CSS = 'frontend/src/pixel-ui.css'
SRC = 'frontend/src/assets/pixel/arcblade-title-logo-{}.png'
OUT = 'frontend/src/assets/pixel/arcblade-title-logo-{}-fire.png'
MASK_OUT = 'frontend/src/assets/pixel/arcblade-title-logo-{}-ember-mask.png'
HELL = {'base': '#d81c22', 'mid': '#ff7048', 'tip': '#ffc09a', 'ring': '#5c0610'}


def rgba(hex_color):
    return tuple(int(hex_color[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


def button_band():
    """버튼 윗변 불길 띠 SVG를 61x15 색 격자로 읽는다."""
    css = open(CSS, encoding='utf-8').read()
    i = css.index('bottom: calc(100% - 2px); height: 10px;')
    svg = css[i:css.index('</svg>', i)]
    grid = [[None] * 61 for _ in range(15)]
    for color, d in re.findall(r"fill='%23([0-9a-f]{6})' d='([^']+)'", svg):
        for x, y, w in re.findall(r'M(\d+) (\d+)h(\d+)', d):
            for k in range(int(w)):
                grid[int(y)][int(x) + k] = rgba('#' + color)
    return grid


def load(key):
    logo = Image.open(SRC.format(key)).convert('RGBA')
    w, h = logo.size
    W, H = w + PAD * 2, h + PAD * 2
    solid = [[False] * W for _ in range(H)]
    for y in range(h):
        for x in range(w):
            if logo.getpixel((x, y))[3] > 0:
                solid[y + PAD][x + PAD] = True

    def free(x, y):
        return 0 <= x < W and 0 <= y < H and not solid[y][x]
    tops = [(x, y) for y in range(H) for x in range(W) if solid[y][x] and free(x, y - 1)]
    return W, H, solid, free, tops


def super_hard():
    W, H, solid, free, tops = load('super-hard')
    band = button_band()
    sheet = Image.new('RGBA', (W, H * 3), (0, 0, 0, 0))
    for frame in range(3):
        for x, y in tops:
            for r in range(5):
                # 버튼처럼 맨 아랫줄은 테두리(로고 외곽선)에 1줄 겹친다.
                ty = y - 4 + r
                c = band[frame * 5 + r][x % 61]
                if c and (free(x, ty) or ty == y):
                    sheet.putpixel((x, ty + H * frame), c)
    sheet.save(OUT.format('super-hard'), optimize=True)
    ember_mask('super-hard', W, H, free, tops)


def hell():
    W, H, solid, free, tops = load('hell')

    def color_at(k, n):
        if k == n:
            return rgba(HELL['tip'])
        return rgba(HELL['mid'] if k * 2 > n else HELL['base'])

    sheet = Image.new('RGBA', (W, H * 3), (0, 0, 0, 0))
    for frame in range(3):
        rng = random.Random(f'hell-{frame}')
        px = {}
        for y in range(H):
            for x in range(W):
                # 캔버스 바깥은 로고가 아니므로 이웃 판정에서 제외한다(가장자리 사각 테두리 방지).
                if free(x, y) and any(0 <= x + dx < W and 0 <= y + dy < H and solid[y + dy][x + dx] for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                    px[(x, y)] = rgba(HELL['ring'])
        for y in range(H):
            for x in range(W):
                if not solid[y][x]:
                    continue
                if free(x, y - 1) and rng.random() < 0.7:
                    n = rng.choice((1, 1, 2, 2, 3)) if rng.random() < 0.75 else rng.randint(3, 6)
                    for k in range(1, n + 1):
                        if not free(x, y - k):
                            break
                        px[(x, y - k)] = color_at(k, n)
                for dx, dy in ((-1, 0), (1, 0), (0, 1)):
                    if free(x + dx, y + dy) and rng.random() < 0.35:
                        n = rng.randint(1, 2)
                        for k in range(1, n + 1):
                            if not free(x + dx * k, y + dy * k):
                                break
                            px[(x + dx * k, y + dy * k)] = color_at(k, n)
        for (x, y), c in px.items():
            sheet.putpixel((x, y + H * frame), c)
    sheet.save(OUT.format('hell'), optimize=True)
    ember_mask('hell', W, H, free, tops)


def ember_mask(key, W, H, free, tops):
    """위쪽 가장자리 위 14줄까지, 위로 갈수록 옅어지는 불씨 표시 영역."""
    mask = Image.new('L', (W, H), 0)
    for x, y in tops:
        for d in range(1, 15):
            ty = y - d
            if not free(x, ty):
                break
            a = 255 if d <= 5 else int(255 * (14 - d) / 9)
            if a > mask.getpixel((x, ty)):
                mask.putpixel((x, ty), a)
    out = Image.new('RGBA', (W, H), (255, 255, 255, 0))
    out.putalpha(mask)
    out.save(MASK_OUT.format(key), optimize=True)


super_hard()
hell()
print('ok')
