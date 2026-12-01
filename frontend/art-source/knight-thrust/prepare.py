from pathlib import Path

from PIL import Image, ImageOps


ART = Path(__file__).resolve().parent
PIXEL = ART.parent.parent / 'src/assets/pixel'
PLAN = ART.parent / 'effect-image-plan'
ITEM = '23-knight-thrust'
CELL = (32, 42)


def lean(source, drop, head_shift=0):
    frame = Image.new('RGBA', CELL)
    frame.paste(source.crop((0, 25, 32, 42)), (0, 25))
    for y in range(25):
        x = head_shift if y < 15 else round(head_shift * (24 - y) / 10)
        frame.paste(source.crop((0, y, 32, y + 1)), (x, y + drop))
    return frame


def paint(frame, palette, x, y, rows):
    for dy, row in enumerate(rows):
        for dx, color in enumerate(row):
            if color != '.':
                frame.putpixel((x + dx, y + dy), palette[color])


def down_poses(idle, stride, palette):
    load = lean(idle, 2)
    strike = lean(stride, 3)
    recover = lean(idle, 1)
    paint(load, palette, 19, 23, ['.FFFFF', 'FMNLKF', 'FMMLKF', 'FKKHF', '.FFFF'])
    paint(strike, palette, 19, 25, ['FFFFF', 'FKMLKF', '.FMLKF', '.FLMLF', '.FMNNF',
                                     '.FNNLF', '.FKKKF', '..FFF'])
    paint(recover, palette, 20, 24, ['.FFFF', 'FKMLKF', 'FMMLKF', 'FKKHF', '.FFFF'])
    return [load, strike, recover]


def up_poses(idle, stride, palette):
    poses = [
        (lean(idle, 2), 20, ['..FFFF', '.FKMMF', 'FKKMLF', 'FKKHF', 'FFFFF']),
        (lean(stride, 1), 13, ['...FFF', '..FKLF', '..FKLF', '.FKLHF', '.FKLLF', 'FKKHF', '.FFFF']),
        (lean(idle, 1), 17, ['..FFFF', '.FKMLF', '.FKLLF', 'FKKLF', '.FFFF']),
    ]
    frames = []
    for body, y, arm in poses:
        frame = Image.new('RGBA', CELL)
        paint(frame, palette, 21, y, arm)
        # The arm extends away from the viewer, behind the armor and helmet.
        frame.alpha_composite(body)
        frames.append(frame)
    return frames


def right_poses(idle, stride, palette):
    load = lean(idle, 2, -2)
    strike = lean(stride, 2, 3)
    recover = lean(idle, 1, 1)
    paint(load, palette, 12, 25, ['...FFFF', '.FFKMLF', 'FKLMMF', 'FLNMLF', 'FKKLF', '.FFFF'])
    paint(strike, palette, 12, 25, ['......FFFFFFFFFFF', '...FFFKKLLMMMLLKF',
                                     '..FKLLLMMMMNNNMLF', '.FKNNLMMMMNNMMKKF',
                                     '.FKMLLKKKLLLKKFF', '..FFFFFFFFFFFFF'])
    paint(recover, palette, 13, 25, ['...FFFFFFFF', '..FKLMMNNKF', '.FKLMMMLLKF',
                                      '.FKKLLLKKFF', '..FFFFFFFF'])
    return [load, strike, recover]


def save(poses, idle):
    sheet = Image.new('RGBA', (32 * 9, 42))
    for i, frame in enumerate(poses[0] + poses[1] + poses[2]):
        sheet.paste(frame, (i * 32, 0))
    sheet.save(PIXEL / 'knight-thrust.png')
    sheet.save(PLAN / 'processed' / f'{ITEM}.png')

    preview = []
    for down, up, right in [*zip(*poses), idle]:
        strip = Image.new('RGB', (168, 54), '#142731')
        for i, frame in enumerate((up, ImageOps.mirror(right), down, right)):
            strip.paste(frame, (i * 40 + 8, 6), frame)
        preview.append(strip.resize((672, 216), Image.Resampling.NEAREST))
    preview[0].save(PLAN / 'previews' / f'{ITEM}.gif', save_all=True,
                    append_images=preview[1:], duration=[80, 170, 100, 650], loop=0)


def main():
    down = Image.open(PIXEL / 'knight.png').convert('RGBA')
    walk = Image.open(PIXEL / 'knight-walk.png').convert('RGBA')
    dirs = Image.open(PIXEL / 'knight-directions.png').convert('RGBA')
    palette = dict(zip('ABCDEFGHIJKLMNO', sorted({p for p in down.getdata() if p[3]})))
    up = dirs.crop((0, 0, 32, 42))
    right = dirs.crop((224, 0, 256, 42))
    poses = (down_poses(down, walk.crop((0, 0, 32, 42)), palette),
             up_poses(up, dirs.crop((32, 0, 64, 42)), palette),
             right_poses(right, dirs.crop((256, 0, 288, 42)), palette))
    save(poses, (down, up, right))


if __name__ == '__main__':
    main()
