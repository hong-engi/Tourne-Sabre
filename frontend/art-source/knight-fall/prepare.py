from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


ART = Path(__file__).resolve().parent
PIXEL = ART.parent.parent / 'src/assets/pixel'
PLAN = ART.parent / 'effect-image-plan'
ITEM = '24-knight-fall'
CELL = (32, 42)


def art(canvas, palette, color, points, outline=None):
    draw = ImageDraw.Draw(canvas)
    draw.polygon(points, fill=palette[color], outline=palette[outline] if outline else None)


def stamp(frame, part, x, bottom, angle=0):
    part = part.rotate(angle, resample=Image.Resampling.NEAREST, expand=True)
    part = part.crop(part.getbbox())
    frame.alpha_composite(part, (x - part.width // 2, bottom - part.height))


def kneel(source, view, palette):
    center, bottom, tilt = {'down': (16, 34, -5), 'up': (16, 33, 4), 'right': (17, 33, -8)}[view]
    frame = Image.new('RGBA', CELL)
    art(frame, palette, 'G', [(3, 35), (9, 28), (22, 28), (29, 34), (29, 38), (21, 40), (8, 39)], 'F')
    art(frame, palette, 'I', [(4, 35), (8, 30), (10, 31), (9, 37), (5, 37)])
    art(frame, palette, 'K', [(8, 36), (12, 34), (17, 35), (17, 39), (14, 41), (8, 41), (6, 39)], 'F')
    art(frame, palette, 'M', [(8, 38), (11, 36), (14, 36), (15, 38), (12, 39), (8, 39)])
    art(frame, palette, 'K', [(19, 35), (23, 34), (26, 37), (25, 40), (19, 40), (17, 38)], 'F')
    stamp(frame, source.crop((0, 0, 32, 30)), center, bottom, tilt)
    return frame


def tip(source, view, palette):
    center, bottom, tilt = {'down': (17, 36, -20), 'up': (15, 34, 22), 'right': (18, 36, -34)}[view]
    frame = Image.new('RGBA', CELL)
    art(frame, palette, 'G', [(2, 35), (7, 32), (13, 28), (21, 30), (26, 36), (27, 40), (16, 41), (5, 39)], 'F')
    art(frame, palette, 'I', [(5, 36), (13, 31), (11, 37), (8, 38)])
    art(frame, palette, 'K', [(6, 38), (10, 35), (15, 35), (16, 39), (12, 41), (7, 41)], 'F')
    art(frame, palette, 'M', [(8, 38), (11, 37), (14, 37), (13, 39), (9, 39)])
    stamp(frame, source.crop((0, 0, 32, 25)), center, bottom, tilt)
    if view != 'up':
        art(frame, palette, 'K', [(21, 34), (24, 33), (27, 37), (29, 38), (28, 41), (22, 41), (21, 39)], 'F')
        art(frame, palette, 'L', [(23, 38), (25, 36), (26, 38), (27, 39), (24, 40)])
    return frame


def prone(source, view, palette):
    frame = Image.new('RGBA', CELL)
    if view == 'up':
        art(frame, palette, 'K', [(17, 34), (25, 32), (30, 35), (30, 38), (27, 40), (24, 39), (23, 41), (18, 41), (15, 38)], 'F')
        art(frame, palette, 'G', [(5, 28), (11, 24), (18, 26), (23, 30), (27, 32), (28, 36), (24, 39), (15, 40), (9, 37), (5, 34)], 'F')
        art(frame, palette, 'H', [(7, 29), (13, 26), (18, 28), (21, 31), (25, 33), (24, 36), (20, 37), (16, 33), (12, 34), (9, 36)])
        art(frame, palette, 'I', [(10, 26), (14, 25), (18, 27), (17, 30), (13, 30), (10, 29)], 'F')
        art(frame, palette, 'I', [(8, 31), (12, 31), (14, 34), (12, 36), (8, 35)], 'F')
        head = source.crop((8, 1, 25, 17)).resize((15, 14), Image.Resampling.NEAREST)
        stamp(frame, head, 10, 36, 38)
    else:
        art(frame, palette, 'K', [(2, 34), (7, 31), (11, 31), (17, 35), (15, 39), (10, 41), (4, 39), (1, 37)], 'F')
        art(frame, palette, 'L', [(3, 35), (6, 33), (8, 33), (9, 35), (7, 37), (3, 37)])
        art(frame, palette, 'G', [(4, 33), (9, 28), (15, 26), (21, 29), (26, 34), (22, 40), (14, 41), (9, 38), (2, 38)], 'F')
        art(frame, palette, 'H', [(6, 34), (11, 29), (17, 28), (20, 30), (16, 33), (13, 33), (9, 37), (5, 37)])
        art(frame, palette, 'I', [(11, 30), (16, 28), (21, 30), (23, 33), (19, 37), (14, 36), (11, 34)], 'F')
        art(frame, palette, 'J', [(13, 31), (16, 30), (19, 31), (19, 33), (15, 34), (13, 33)])
        art(frame, palette, 'K', [(15, 36), (19, 35), (24, 36), (25, 39), (23, 41), (18, 41), (15, 40)], 'F')
        if view == 'right':
            stamp(frame, source.crop((9, 1, 28, 17)), 22, 40, -27)
        else:
            stamp(frame, source.crop((7, 0, 25, 15)), 22, 41, -18)
    return frame


def save(poses, reference):
    sheet = Image.new('RGBA', (32 * 9, 42))
    for i, frame in enumerate(frame for row in poses for frame in row):
        sheet.paste(frame, (i * 32, 0))
    sheet.save(PIXEL / 'knight-fall.png')
    sheet.save(PLAN / 'processed' / f'{ITEM}.png')

    background = Image.new('RGB', (168, 54), '#142731')
    preview = []
    for down, up, right in (reference, *zip(*poses)):
        panel = background.copy()
        for i, frame in enumerate((up, ImageOps.mirror(right), down, right)):
            panel.paste(frame, (8 + i * 40, 6), frame)
        preview.append(panel)
    fallen = preview[-1]
    for strength in (.8, .6, .4, .2, 0):
        preview.append(Image.blend(background, fallen, strength))
    preview = [panel.resize((672, 216), Image.Resampling.NEAREST) for panel in preview]
    preview[0].save(PLAN / 'previews' / f'{ITEM}.gif', save_all=True,
                    append_images=preview[1:], duration=[450, 100, 110, 390, 130, 130, 130, 130, 130], loop=0)


def main():
    front = Image.open(PIXEL / 'knight.png').convert('RGBA')
    directions = Image.open(PIXEL / 'knight-directions.png').convert('RGBA')
    reference = front, directions.crop((0, 0, 32, 42)), directions.crop((224, 0, 256, 42))
    palette = dict(zip('ABCDEFGHIJKLMNO', sorted({p for p in front.getdata() if p[3]})))
    poses = [[make(source, view, palette) for make in (kneel, tip, prone)]
             for source, view in zip(reference, ('down', 'up', 'right'))]
    save(poses, reference)


if __name__ == '__main__':
    main()
