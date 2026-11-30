from pathlib import Path

from PIL import Image


ART = Path(__file__).resolve().parent
PIXEL = ART.parent.parent / 'src/assets/pixel'
PLAN = ART.parent / 'effect-image-plan'
ITEM = '21-knight-walk'
FRAME_MS = 90

OUTLINE = (3, 11, 21, 255)
CLOTH = (6, 51, 58, 255)
ARMOR = {
    'F': OUTLINE,
    'H': (31, 72, 80, 255),
    'K': (97, 118, 124, 255),
    'L': (124, 144, 146, 255),
    'M': (158, 187, 176, 255),
    'N': (179, 194, 183, 255),
}

PLANTED = ['...FFF', '..FLLKF', '..FNMLF', '..FMLHF', '..FLKHF',
           '..FLKHF', '.FMNKF', 'FNNMLF', 'FKKKHF', 'FFFFF']
HEEL_OFF = ['...FFF', '..FKLKF', '..FLKHF', '..FLKHF', '..FKHHF',
            '..FKHF', '.FLKHF', 'FKLHF', 'FFFFF']
LIFTED = ['...FFF', '..FKLKF', '..FMLHF', '..FLKHF', '..FKHF',
          '.FLKHF', '.FKKHF', '.FFFF']
PASSING = ['...FFF', '..FLLKF', '..FNMLF', '..FMLHF', '..FLKHF',
           '..FLKHF', '.FMKHF', '.FKKHF', '.FFFFF']


def paint(frame, x, y, rows, swapped):
    for dy, row in enumerate(rows):
        for dx, color in enumerate(row):
            if color != '.':
                px = x + dx
                frame.putpixel((frame.width - 1 - px if swapped else px, y + dy), ARMOR[color])


def body_without_limbs(idle):
    body = Image.new('RGBA', idle.size)
    body.paste(idle.crop((0, 0, idle.width, 37)))
    # The cape continues behind the legs and the cloth shows behind the swinging gauntlets.
    for x, end in ((6, 11), (20, 25)):
        body.paste(CLOTH, (x, 24, end, 28))
    for x, end in ((8, 13), (19, 24)):
        body.paste(CLOTH, (x, 32, end, 36))
    body.paste(OUTLINE, (8, 36, 24, 37))
    return body


def make_frame(body, lifted_leg, settle, swing, swapped):
    frame = Image.new('RGBA', body.size)
    frame.paste(body, (0, settle))
    # Each boot tracks forward and back underneath its hip throughout the cycle.
    paint(frame, 7, 32, lifted_leg, not swapped)
    paint(frame, 7, 32, PLANTED, swapped)
    gauntlet = ['FFFFF', 'FNNKF', 'FNNKF', 'FMKKF', '.FKF', '..F']
    paint(frame, 6, 23 + settle - swing, gauntlet, swapped)
    paint(frame, 20, 23 + settle + swing, gauntlet, swapped)
    return frame


def main():
    idle = Image.open(PIXEL / 'knight.png').convert('RGBA')
    body = body_without_limbs(idle)
    frames = [make_frame(body, lifted_leg, settle, swing, swapped)
              for swapped in (False, True)
              for lifted_leg, settle, swing in ((HEEL_OFF, 0, 1), (LIFTED, 1, 0), (PASSING, 0, -1))]
    sheet = Image.new('RGBA', (idle.width * len(frames), idle.height))
    frame_dir = ART / 'frames'
    frame_dir.mkdir(exist_ok=True)
    previews = []
    for index, frame in enumerate(frames):
        frame.save(frame_dir / f'{index + 1:02d}.png')
        sheet.paste(frame, (idle.width * index, 0))
        background = Image.new('RGB', (idle.width + 20, idle.height + 12), '#142731')
        background.paste(frame, (10, 6), frame)
        previews.append(background.resize((background.width * 4, background.height * 4), Image.Resampling.NEAREST))
    sheet.save(PIXEL / 'knight-walk.png')
    sheet.save(PLAN / 'processed' / f'{ITEM}.png')
    previews[0].save(PLAN / 'previews' / f'{ITEM}.gif', save_all=True,
                     append_images=previews[1:], duration=FRAME_MS, loop=0)


if __name__ == '__main__':
    main()
