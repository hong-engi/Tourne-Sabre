"""Convert generated animation sheets into aligned, palette-matched runtime strips."""
import argparse
import io
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[2] / 'src/assets/pixel/effects'
OUTLINE = (16, 24, 35, 255)
SHEETS = {
    'flame-jet': (4, 2, 64, 'nozzle'),
    'root-burst': (3, 2, 48, 'ground'),
    'resonance-ripple': (2, 2, 48, 'center'),
}


def threshold(image):
    return image.getchannel('A').point(lambda a: 255 if a >= 144 else 0)


def grid_edges(mask, count, horizontal):
    width, height = mask.size
    length = width if horizontal else height
    edges = [0]
    for i in range(1, count):
        expected = i * length / count
        delta = round(length / count * .17)
        options = range(round(expected) - delta, round(expected) + delta + 1)
        def ink(pos):
            band = (pos - 2, 0, pos + 3, height) if horizontal else (0, pos - 2, width, pos + 3)
            return (mask.crop(band).histogram()[255], abs(pos - expected))
        edges.append(min(options, key=ink))
    return edges + [length]


def palette_for(name):
    reference = Image.open(DEST / f'{name}.png').convert('RGBA')
    colors = sorted({p[:3] for p in reference.getdata() if p[3]} | {OUTLINE[:3]})
    assert len(colors) <= 16
    palette = Image.new('P', (1, 1))
    palette.putpalette([channel for color in colors + [colors[-1]] * (256 - len(colors)) for channel in color])
    return palette


def clean(image):
    edits = []
    alpha = image.getchannel('A')
    for y in range(image.height):
        for x in range(image.width):
            before = image.getpixel((x, y))
            if not before[3]:
                continue
            neighbours = [alpha.getpixel((i, j)) for j in range(max(0, y - 1), min(image.height, y + 2))
                          for i in range(max(0, x - 1), min(image.width, x + 2)) if (i, j) != (x, y)]
            if not any(neighbours):
                after = (0, 0, 0, 0)
            elif len(neighbours) < 8 or not all(neighbours):
                after = OUTLINE if max(before[:3]) < 48 else before
            else:
                after = before
            if before != after:
                image.putpixel((x, y), after)
                edits.append([x, y, before, after])
    return edits


def anchor(frame, placement):
    if placement == 'nozzle':
        mask = frame.crop((0, 0, max(1, round(frame.width * .18)), frame.height)).getchannel('A')
        _, top, _, bottom = mask.getbbox()
        return 0, (top + bottom) // 2
    if placement == 'ground':
        return frame.width * 2 // 5, frame.height * 4 // 5
    return frame.width // 2, frame.height // 2


def prepare(name, spec, process):
    columns, rows, resolution, placement = spec
    source = Image.open(HERE / f'{name}-source.png').convert('RGBA')
    mask = threshold(source)
    source.putalpha(mask)
    x_edges, y_edges = grid_edges(mask, columns, True), grid_edges(mask, rows, False)
    cells = []
    for j in range(rows):
        for i in range(columns):
            box = (x_edges[i], y_edges[j], x_edges[i+1], y_edges[j+1])
            cell = source.crop(box)
            bounds = cell.getchannel('A').getbbox()
            assert bounds, (name, i, j)
            cells.append((box, cell.crop(bounds)))
    step = max(max(cell.size) for _, cell in cells) / resolution
    palette = palette_for(name)
    fixes, quantized, frames, metadata = [], [], [], []
    for box, cell in cells:
        buf = io.BytesIO()
        cell.save(buf, format='PNG')
        result = process(buf.getvalue(), mode='full', force_step=step)
        fixed = Image.open(io.BytesIO(result['png'])).convert('RGBA')
        fixes.append(fixed.copy())
        fixed.putalpha(threshold(fixed))
        fixed = fixed.crop(fixed.getchannel('A').getbbox())
        frame = fixed.convert('RGB').quantize(palette=palette, dither=Image.Dither.NONE).convert('RGBA')
        frame.putalpha(fixed.getchannel('A'))
        quantized.append(frame.copy())
        edits = clean(frame)
        frames.append(frame)
        metadata.append({'cell':box, 'anchor':anchor(frame, placement), 'edits':edits})

    anchors = [entry['anchor'] for entry in metadata]
    left, top = max(x for x, _ in anchors), max(y for _, y in anchors)
    right = max(frame.width - x for frame, (x, _) in zip(frames, anchors))
    bottom = max(frame.height - y for frame, (_, y) in zip(frames, anchors))
    width, height = left + right + 2, top + bottom + 2
    strip = Image.new('RGBA', (width * len(frames), height))
    quantized_strip = Image.new('RGBA', strip.size)
    for i, (frame, (x, y)) in enumerate(zip(frames, anchors)):
        origin = (i * width + 1 + left - x, 1 + top - y)
        strip.paste(frame, origin)
        quantized_strip.paste(quantized[i], origin)
    assert len({p[:3] for p in strip.getdata() if p[3]}) <= 16
    assert set(strip.getchannel('A').getdata()) == {0, 255}
    strip.save(DEST / f'{name}-animation.png')
    quantized_strip.save(HERE / f'{name}-quantized.png')

    fixed_w, fixed_h = max(im.width for im in fixes), max(im.height for im in fixes)
    fixed_sheet = Image.new('RGBA', (fixed_w * len(fixes), fixed_h))
    for i, frame in enumerate(fixes):
        fixed_sheet.paste(frame, (i * fixed_w, 0))
    fixed_sheet.save(HERE / f'{name}-fixer.png')
    return strip, (width, height), {'force_step':step, 'frame_size':[width,height],
                                   'sheet_anchor':[left+1,top+1], 'frames':metadata}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('fixer_python')
    args = parser.parse_args()
    sys.path.insert(0, args.fixer_python)
    from pixelfixer.api import process

    preview = Image.new('RGB', (8 * 128 + 12, len(SHEETS) * 112), '#172931')
    labels = ImageDraw.Draw(preview)
    records = {}
    for row, (name, spec) in enumerate(SHEETS.items()):
        strip, (width, height), records[name] = prepare(name, spec, process)
        y = row * 112
        labels.text((8, y + 5), name + '  ·  40 / 80 px', fill='#c0d1d8')
        for i in range(spec[0] * spec[1]):
            image = strip.crop((i * width, 0, (i + 1) * width, height))
            for display, dx in [(40, 0), (80, 44)]:
                shown = image.copy()
                shown.thumbnail((display, display), Image.Resampling.NEAREST)
                if max(shown.size) < display:
                    scale = display / max(shown.size)
                    shown = shown.resize(tuple(round(v * scale) for v in shown.size), Image.Resampling.NEAREST)
                preview.paste(shown, (8 + i * 128 + dx, y + 20 + (80 - shown.height) // 2), shown)
    preview.save(HERE / 'preview.png')
    (HERE / 'metadata.json').write_text(json.dumps(records, indent=2) + '\n')


if __name__ == '__main__':
    main()
