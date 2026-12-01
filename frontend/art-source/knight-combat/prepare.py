from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


ART = Path(__file__).resolve().parent
PIXEL = ART.parent.parent / 'src/assets/pixel'
PLAN = ART.parent / 'effect-image-plan'
CELL = (32, 42)
VIEWS = ('down', 'up', 'right')


def pixels(frame, palette, x, y, rows):
    for dy, row in enumerate(rows):
        for dx, color in enumerate(row):
            if color != '.':
                frame.putpixel((x + dx, y + dy), palette[color])


def body(source, depth, shift=0, split=28):
    frame = Image.new('RGBA', CELL)
    frame.paste(source.crop((0, split, 32, 42)), (0, split))
    for y in range(split):
        x = round(shift * min(1, (split - 1 - y) / 12))
        frame.paste(source.crop((0, y, 32, y + 1)), (x, y + depth))
    return frame


def cape(frame, palette, outline, fold):
    draw = ImageDraw.Draw(frame)
    draw.polygon(outline, fill=palette['G'], outline=palette['F'])
    draw.polygon(fold, fill=palette['I'])


def dash_front(idle, stride, palette, rear=False):
    launch = body(idle, 3, split=22)
    rush = body(stride, 4 if not rear else 2, split=21)
    landing = body(stride, 2, split=22)
    if rear:
        cloak = rush.copy()
        cloak.paste((0, 0, 0, 0), (2, 24, 31, 36))
        cape(cloak, palette, [(6, 24), (24, 23), (28, 28), (27, 32), (28, 36),
                             (23, 39), (17, 36), (12, 39), (6, 36), (4, 31)],
             [(7, 28), (12, 25), (15, 26), (13, 30), (12, 35), (10, 36), (7, 34)])
        pixels(cloak, palette, 20, 28, ['H..', 'HH.', '.HH', '.HH', '..H'])
        rush = cloak
    else:
        pixels(rush, palette, 19, 26, ['..FFFF', '.FKMLF', 'FKMNLF', 'FLMNKF', 'FKKHF', '.FFFF'])
        pixels(rush, palette, 6, 27, ['..FFFF', '.FKLLF', 'FKLHF', 'FKKHF', '.FFFF'])
    return [launch, rush, landing]


def dash_side(idle, stride, palette):
    launch = body(idle, 3, -2, split=22)
    rush = body(stride, 3, 3, split=24)
    landing = body(stride, 1, 1, split=23)
    rush.paste((0, 0, 0, 0), (0, 27, 13, 35))
    cape(rush, palette, [(1, 27), (7, 28), (13, 25), (17, 27), (17, 32),
                         (12, 33), (7, 32), (3, 32), (0, 30)],
         [(2, 29), (7, 29), (12, 27), (14, 28), (11, 30), (7, 31), (3, 31)])
    pixels(rush, palette, 12, 26, ['.FFFFFF', 'FKLLMLFF', 'FKMNNMKKF', 'FKLLKKKFF', '.FFFFFFF'])
    pixels(landing, palette, 13, 26, ['.FFFFF', 'FKLMLF', 'FLNNLF', 'FKKLF', '.FFFF'])
    return [launch, rush, landing]


def hurt(idle, palette, view):
    shift = {'down': -2, 'up': 2, 'right': -3}[view]
    brace = body(idle, 3, shift, split=24)
    release = body(idle, 1, int(shift / 2), split=24)
    if view == 'down':
        pixels(brace, palette, 7, 24, ['..FFFF', '.FKLLF', 'FKMNLF', 'FMNLKF', 'FKKHF', '.FFFF'])
        pixels(brace, palette, 19, 24, ['.FFFFF', 'FKMLKF', 'FKMNLF', '.FKKKF', '..FFFF'])
    elif view == 'right':
        pixels(brace, palette, 13, 22, ['...FFFFF', '..FKMLKF', '.FKMNNLF', 'FKMMLKF', 'FKKLLFF', '.FFFFF'])
    return [brace, release]


def save(name, item, poses, idle, durations):
    sheet = Image.new('RGBA', (32 * sum(map(len, poses)), 42))
    for i, frame in enumerate(frame for direction in poses for frame in direction):
        sheet.paste(frame, (i * 32, 0))
    sheet.save(PIXEL / f'knight-{name}.png')
    sheet.save(PLAN / 'processed' / f'{item}.png')
    preview = []
    for down, up, right in (idle, *zip(*poses), idle):
        panel = Image.new('RGB', (168, 54), '#142731')
        for i, frame in enumerate((up, ImageOps.mirror(right), down, right)):
            panel.paste(frame, (8 + i * 40, 6), frame)
        preview.append(panel.resize((672, 216), Image.Resampling.NEAREST))
    preview[0].save(PLAN / 'previews' / f'{item}.gif', save_all=True,
                    append_images=preview[1:], duration=durations, loop=0)


def main():
    front = Image.open(PIXEL / 'knight.png').convert('RGBA')
    walk = Image.open(PIXEL / 'knight-walk.png').convert('RGBA')
    directions = Image.open(PIXEL / 'knight-directions.png').convert('RGBA')
    palette = dict(zip('ABCDEFGHIJKLMNO', sorted({p for p in front.getdata() if p[3]})))
    idle = front, directions.crop((0, 0, 32, 42)), directions.crop((224, 0, 256, 42))
    dash = (dash_front(idle[0], walk.crop((0, 0, 32, 42)), palette),
            dash_front(idle[1], directions.crop((32, 0, 64, 42)), palette, rear=True),
            dash_side(idle[2], directions.crop((256, 0, 288, 42)), palette))
    impacts = [hurt(frame, palette, view) for frame, view in zip(idle, VIEWS)]
    save('dash', '25-knight-dash', dash, idle, [400, 50, 140, 70, 480])
    save('hurt', '26-knight-hurt', impacts, idle, [400, 70, 80, 480])


if __name__ == '__main__':
    main()
