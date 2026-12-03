"""Draw the enemy swords and separate the Swordsaint's painted-in weapon."""

from pathlib import Path
import json

from PIL import Image, ImageDraw, ImageFilter


PLAN = Path(__file__).resolve().parent
WEAPONS = PLAN.parents[1] / 'src/assets/pixel/weapons'


def swordsaint(d):
    d.polygon([(8, 1), (15, 10), (15, 44), (8, 44)], '#252427')
    d.polygon([(8, 1), (10, 8), (10, 42), (8, 44)], '#333135')
    d.rectangle((10, 13, 12, 42), '#18181d')
    d.polygon([(8, 1), (15, 10), (15, 44), (13, 44), (13, 11)], '#7a5b34')
    d.line([(8, 1), (15, 10), (15, 43)], '#b08a49')
    d.line([(15, 12), (15, 25)], '#c19a51')
    d.rectangle((10, 45, 13, 59), '#252427')
    d.line([(10, 49), (13, 50)], '#534534')
    d.line([(10, 53), (13, 54)], '#534534')
    d.line([(10, 57), (13, 58)], '#534534')
    d.polygon([(9, 59), (14, 59), (15, 61), (13, 62), (10, 62), (8, 61)], '#93713a')
    d.polygon([(4, 43), (8, 44), (9, 42), (11, 40), (13, 40), (15, 42),
               (16, 44), (19, 43), (19, 45), (16, 47), (7, 47), (4, 45)], '#77562f')
    d.line([(5, 44), (8, 46), (9, 45), (11, 42), (13, 42), (15, 45), (17, 46), (18, 44)], '#c19a51')
    d.rectangle((11, 44, 12, 46), '#2e2929')


def spinner(d):
    d.polygon([(9, 1), (17, 5), (18, 10), (18, 24), (15, 28), (15, 33),
               (6, 36), (5, 28), (3, 25), (3, 10)], '#a84332')
    d.polygon([(9, 1), (11, 3), (7, 11), (7, 25), (9, 29), (8, 34), (6, 34),
               (5, 28), (3, 25), (3, 10)], '#ffab72')
    d.polygon([(11, 5), (16, 9), (16, 23), (12, 29), (9, 29), (8, 25), (8, 12)], '#df6945')
    d.polygon([(14, 11), (15, 14), (15, 22), (11, 27), (11, 23), (13, 19)], '#7c352c')
    d.line([(5, 12), (5, 23), (7, 27)], '#ffd5a5')
    d.rectangle((8, 35, 11, 44), '#50282a')
    d.line([(8, 38), (11, 38)], '#a84332')
    d.line([(8, 41), (11, 41)], '#a84332')
    d.polygon([(1, 30), (5, 33), (13, 33), (17, 30), (17, 34), (13, 37), (6, 37),
               (2, 35)], '#8a392d')
    d.line([(2, 31), (4, 34), (13, 34), (16, 31)], '#ffab72')
    d.rectangle((7, 44, 12, 46), '#a84332')
    d.line([(8, 44), (11, 44)], '#ffab72')


def duelist(d):
    d.polygon([(8, 1), (11, 8), (11, 36), (13, 42), (10, 47), (6, 46), (5, 41), (5, 12)], '#ba9c9e')
    d.polygon([(8, 1), (8, 36), (7, 41), (8, 45), (6, 44), (5, 41), (5, 12)], '#eee0d6')
    d.polygon([(9, 10), (10, 12), (10, 37), (11, 41), (9, 44), (9, 37)], '#7c3b53')
    d.rectangle((7, 46, 10, 55), '#69293e')
    d.line([(8, 48), (10, 49), (8, 51), (10, 53)], '#ae6575')
    d.polygon([(2, 38), (5, 43), (9, 44), (13, 42), (16, 39), (15, 44), (11, 47),
               (6, 47), (3, 44), (1, 40)], '#673349')
    d.line([(2, 39), (5, 44), (9, 45), (13, 43), (15, 41)], '#d2a4aa')
    d.polygon([(7, 55), (10, 55), (11, 57), (8, 58), (6, 57)], '#a96576')


def bladedancer(d):
    d.polygon([(9, 1), (15, 6), (18, 13), (18, 22), (16, 30), (12, 39), (7, 40),
               (10, 33), (12, 25), (13, 18), (12, 10)], '#a59bb8')
    d.polygon([(9, 1), (15, 6), (18, 13), (18, 22), (16, 30), (12, 39), (10, 38),
               (14, 28), (16, 21), (16, 13), (13, 6)], '#fff0df')
    d.polygon([(13, 10), (15, 14), (15, 21), (13, 29), (9, 37), (8, 38), (11, 30),
               (13, 21), (13, 15)], '#615470')
    d.polygon([(7, 37), (11, 39), (7, 49), (4, 48)], '#47374e')
    d.line([(8, 41), (6, 43), (7, 45), (5, 47)], '#80617c')
    d.polygon([(3, 35), (7, 37), (15, 37), (14, 40), (9, 41), (5, 39)], '#9d755d')
    d.line([(4, 36), (7, 38), (13, 38)], '#efd09e')
    d.polygon([(4, 47), (8, 49), (6, 50), (3, 49)], '#d39c68')


def sabre_sentinel(d):
    d.polygon([(10, 1), (15, 4), (19, 10), (20, 16), (19, 22), (15, 31), (12, 38),
               (5, 39), (8, 31), (12, 24), (14, 17), (14, 11)], '#eab35c')
    d.polygon([(10, 1), (15, 4), (19, 10), (20, 16), (19, 22), (15, 31), (12, 38),
               (10, 38), (13, 31), (17, 22), (18, 16), (17, 10), (14, 5)], '#fff3cc')
    d.polygon([(13, 8), (16, 11), (16, 19), (13, 27), (8, 36), (6, 37), (8, 31),
               (12, 24), (14, 17), (14, 11)], '#965732')
    d.polygon([(6, 37), (10, 39), (7, 48), (3, 48)], '#354461')
    d.line([(7, 42), (5, 43), (6, 45), (4, 46)], '#7893a1')
    d.polygon([(2, 34), (5, 36), (7, 38), (12, 37), (16, 33), (17, 36), (12, 42),
               (9, 46), (6, 49), (4, 48), (7, 45), (8, 42), (4, 40), (2, 38)], '#a86532')
    d.line([(3, 35), (5, 38), (9, 40), (12, 39), (16, 35)], '#ffde90')
    d.polygon([(4, 47), (8, 48), (6, 50), (2, 49)], '#eab35c')


def clock_judge(d):
    d.polygon([(8, 1), (11, 11), (11, 27), (13, 31), (11, 35), (11, 43), (7, 45),
               (6, 35), (4, 31), (6, 27), (6, 12)], '#343943')
    d.polygon([(8, 1), (8, 28), (6, 31), (8, 35), (8, 43), (7, 44), (6, 35),
               (4, 31), (6, 27), (6, 12)], '#565965')
    d.polygon([(9, 10), (10, 14), (10, 28), (12, 31), (10, 34), (10, 43), (9, 43)], '#242730')
    d.polygon([(8, 28), (10, 31), (8, 33), (7, 31)], '#91764c')
    d.rectangle((7, 45, 10, 56), '#2a2a30')
    d.line([(7, 49), (9, 50), (7, 52), (9, 54)], '#47444a')
    d.polygon([(1, 41), (5, 41), (6, 39), (10, 39), (12, 41), (16, 41), (16, 43),
               (12, 44), (10, 48), (6, 48), (4, 44), (1, 43)], '#725937')
    d.polygon([(6, 40), (10, 40), (12, 43), (9, 46), (6, 46), (5, 43)], '#a78954')
    d.rectangle((7, 41, 9, 45), '#292a30')
    d.line([(8, 42), (8, 44), (9, 44)], '#ba9c64')
    d.polygon([(7, 55), (10, 55), (11, 57), (9, 58), (7, 58), (6, 57)], '#91764c')


SWORDS = [
    ('307-swordsaint-sword', 'swordsaint', (24, 64), 42, '#100e12', swordsaint),
    ('308-spinner-sword', 'spinner', (20, 48), 29, '#2c191d', spinner),
    ('309-duelist-sword', 'duelist', (18, 60), 37, '#241923', duelist),
    ('310-bladedancer-sword', 'bladedancer', (20, 52), 34, '#211a2c', bladedancer),
    ('311-sabre-sentinel-sword', 'sabreSentinel', (22, 52), 33, '#1c202d', sabre_sentinel),
    ('312-clock-judge-sword', 'clockJudge', (18, 60), 39, '#13151b', clock_judge),
]


def blade_rectangles(sprite, guard_row):
    alpha = sprite.getchannel('A')
    rectangles = []
    for y in range(guard_row):
        left, _, right, _ = alpha.crop((0, y, alpha.width, y + 1)).getbbox()
        if rectangles and (rectangles[-1][0], rectangles[-1][2]) == (left, right):
            rectangles[-1][3] = y + 1
        else:
            rectangles.append([left, y, right, y + 1])
    return rectangles


def draw_swordsaint_body():
    pixel = WEAPONS.parent
    body = Image.open(pixel / 'swordsaint.png').convert('RGBA')
    d = ImageDraw.Draw(body)
    d.rectangle((0, 34, 24, 39), (0, 0, 0, 0))
    d.rectangle((73, 34, 97, 39), (0, 0, 0, 0))
    d.polygon([(25, 35), (30, 34), (34, 34), (38, 36), (43, 35), (50, 35),
               (57, 35), (62, 36), (66, 34), (69, 35), (72, 35), (72, 38),
               (69, 40), (64, 40), (59, 39), (55, 39), (52, 39), (45, 39),
               (41, 39), (37, 39), (33, 40), (27, 40), (25, 38)], '#060c1b')
    d.polygon([(39, 35), (43, 35), (48, 36), (54, 35), (59, 36), (56, 37),
               (50, 37), (47, 38), (41, 37)], '#41364f')
    d.polygon([(29, 35), (32, 34), (36, 35), (37, 36), (37, 38), (34, 39),
               (30, 38), (28, 39), (27, 37)], '#594963')
    d.line([(29, 36), (32, 35), (34, 35), (36, 36)], '#7d6c84')
    d.polygon([(61, 36), (64, 34), (68, 34), (70, 36), (72, 36), (71, 38),
               (68, 38), (65, 39), (61, 38)], '#594963')
    d.line([(62, 36), (65, 35), (68, 35), (69, 36)], '#7d6c84')
    body.save(pixel / 'swordsaint-body.png')


def main():
    WEAPONS.mkdir(parents=True, exist_ok=True)
    draw_swordsaint_body()
    bounds = {}
    for item, enemy, size, guard_row, outline, draw in SWORDS:
        pixels = Image.new('RGBA', size)
        draw(ImageDraw.Draw(pixels))
        sprite = Image.new('RGBA', size, outline)
        sprite.putalpha(pixels.getchannel('A').filter(ImageFilter.MaxFilter(3)))
        sprite.alpha_composite(pixels)
        sprite.save(WEAPONS / f'{item}.png')
        sprite.save(PLAN / 'processed' / f'{item}.png')
        enlarged = sprite.resize((size[0] * 4, size[1] * 4), Image.Resampling.NEAREST)
        enlarged.save(PLAN / 'previews' / f'{item}.gif')
        bounds[enemy] = {'size': size, 'rectangles': blade_rectangles(sprite, guard_row)}
    entries = [f'  {json.dumps(enemy)}: {json.dumps(entry, separators=(",", ":"))}'
               for enemy, entry in bounds.items()]
    (PLAN.parents[1] / 'src/enemyWeaponBounds.json').write_text('{\n' + ',\n'.join(entries) + '\n}\n')


if __name__ == '__main__':
    main()
