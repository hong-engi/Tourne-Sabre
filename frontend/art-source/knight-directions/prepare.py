import argparse
import io
from pathlib import Path
import sys

import cv2
from PIL import Image, ImageOps


ART = Path(__file__).resolve().parent
PIXEL = ART.parent.parent / 'src/assets/pixel'
PLAN = ART.parent / 'effect-image-plan'
ITEM = '22-knight-directions'
CELL = (32, 42)
FRAME_MS = 90
PITCH = 10.25


def binary_alpha(image):
    image.putalpha(image.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
    return image


def restore(source, process, palette):
    width, height = source.width // 3, source.height // 2
    restored = []
    fixer_dir = ART / 'fixer'
    fixer_dir.mkdir(exist_ok=True)
    for i in range(6):
        x, y = i % 3 * width, i // 3 * height
        cell = binary_alpha(source.crop((x, y, x + width, y + height)))
        left, top, right, bottom = cell.getbbox()
        stream = io.BytesIO()
        cell.crop((left - 14, top - 14, right + 14, bottom + 14)).save(stream, format='PNG')
        cv2.setRNGSeed(0)
        raw = process(stream.getvalue(), mode='full', force_step=PITCH)['png']
        (fixer_dir / f'{i + 1:02d}.png').write_bytes(raw)
        frame = binary_alpha(Image.open(io.BytesIO(raw)).convert('RGBA'))
        frame = frame.crop(frame.getbbox())
        head = frame.crop((0, 0, frame.width, 14)).getbbox()
        anchor = 16 if i < 3 else 18
        sprite = Image.new('RGBA', CELL)
        frame.putdata([nearest_color(pixel, palette) for pixel in frame.getdata()])
        sprite.paste(frame, (anchor - (head[0] + head[2]) // 2, CELL[1] - frame.height))
        restored.append(sprite)
    return restored


def nearest_color(pixel, palette):
    if not pixel[3]:
        return (0, 0, 0, 0)
    return min(palette, key=lambda color: sum((a - b) ** 2 for a, b in zip(pixel[:3], color[:3])))


def paint(frame, x, y, rows, palette):
    for dy, row in enumerate(rows):
        for dx, color in enumerate(row):
            if color != '.':
                frame.putpixel((x + dx, y + dy), palette[color])


def lift(frame, x, width, y, dy):
    box = (x, y, x + width, CELL[1])
    piece = frame.crop(box)
    frame.paste((0, 0, 0, 0), box)
    frame.paste(piece, (x, y + dy), piece)


def settle(frame):
    weighted = frame.copy()
    upper = frame.crop((0, 0, CELL[0], 34))
    weighted.paste((0, 0, 0, 0), (0, 0, CELL[0], 34))
    weighted.paste(upper, (0, 1))
    return weighted


def rear_frames(idle, first, second):
    pass_first, pass_second = idle.copy(), idle.copy()
    lift(pass_first, 18, 9, 37, -1)
    lift(pass_second, 7, 9, 37, -1)
    return [idle, first, settle(first), pass_first, second, settle(second), pass_second]


def profile_contact(source, near_forward, palette):
    frame = source.copy()
    frame.paste((0, 0, 0, 0), (7, 35, CELL[0], CELL[1]))
    near = ['..FFFF', '.FKLNF', '.FKLNF', 'FKLNNF', 'FKNNMF', 'FKKKLF', 'FFFFFF']
    far = ['..FFFF', '.FKLHF', '.FKLHF', 'FKKHF', 'FKKKHF', 'FKKKHF', 'FFFFFF']
    front = ['FMNMF', 'FKLNNF', '.FKLNNFF', '.FKLLNNMF', '..FLNNMLF', '..FKLLKF', '...FFFFF']
    back = ['FKLHF', 'FKKLHF', '.FKKLHFF', '.FKKLLKHF', '..FKKLKHF', '..FKKKHF', '...FFFFF']
    paint(frame, 7 if near_forward else 9, 35, far if near_forward else near, palette)
    paint(frame, 18 if near_forward else 17, 35, front if near_forward else back, palette)
    return frame


def profile_frames(idle, first, second, palette):
    first = profile_contact(first, True, palette)
    second = profile_contact(second, False, palette)
    pass_first, pass_second = idle.copy(), idle.copy()
    lift(pass_first, 18, 7, 38, -2)
    lift(pass_second, 12, 6, 38, -1)
    return [idle, first, settle(first), pass_first, second, settle(second), pass_second]


def save_outputs(rear, profile):
    frame_dir = ART / 'frames'
    frame_dir.mkdir(exist_ok=True)
    sheet = Image.new('RGBA', (CELL[0] * (len(rear) + len(profile)), CELL[1]))
    for direction, frames, offset in (('up', rear, 0), ('right', profile, len(rear))):
        for i, frame in enumerate(frames):
            frame.save(frame_dir / f'{direction}-{i:02d}.png')
            sheet.paste(frame, ((offset + i) * CELL[0], 0))
    sheet.save(PIXEL / 'knight-directions.png')
    sheet.save(PLAN / 'processed' / f'{ITEM}.png')

    front_source = Image.open(PIXEL / 'knight-walk.png').convert('RGBA')
    front = [front_source.crop((i * CELL[0], 0, (i + 1) * CELL[0], CELL[1])) for i in range(6)]
    preview = []
    for up, right, down in zip(rear[1:], profile[1:], front):
        canvas = Image.new('RGB', (168, 54), '#142731')
        for i, frame in enumerate((up, ImageOps.mirror(right), down, right)):
            canvas.paste(frame, (i * 40 + 8, 6), frame)
        preview.append(canvas.resize((canvas.width * 4, canvas.height * 4), Image.Resampling.NEAREST))
    preview[0].save(PLAN / 'previews' / f'{ITEM}.gif', save_all=True,
                    append_images=preview[1:], duration=FRAME_MS, loop=0)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('fixer_python', type=Path)
    args = parser.parse_args()
    sys.path.insert(0, str(args.fixer_python))
    from pixelfixer.api import process

    idle = Image.open(PIXEL / 'knight.png').convert('RGBA')
    colors = sorted({rgba for rgba in idle.getdata() if rgba[3]})
    palette = dict(zip('ABCDEFGHIJKLMNO', colors))
    source = Image.open(ART / 'source.png').convert('RGBA')
    frames = restore(source, process, colors)
    for idle_pose, a, b in (frames[:3], frames[3:]):
        head = idle_pose.crop((0, 0, CELL[0], 24))
        for frame in (a, b):
            frame.paste(head, (0, 0))
    save_outputs(rear_frames(*frames[:3]), profile_frames(*frames[3:], palette))


if __name__ == '__main__':
    main()
